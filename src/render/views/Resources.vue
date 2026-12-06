<script setup lang="ts">
import type {
  BookResource,
  BookStorageSettings,
  DownloadedResource,
  ResourceSource,
  WebResourceAction,
  WebResourceSearchState,
} from '../../interface/Library';
import { ElMessage } from 'element-plus';
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import AddBook from '../components/AddBook.vue';
import WebResourceResults from '../components/WebResourceResults.vue';

const route = useRoute();
const keyword = ref('');
const pendingIds = ref<Record<string, string>>({});
const keywords = computed(() =>
  keyword.value
    .split(/\r?\n/)
    .map((value) => value.trim())
    .filter(Boolean),
);
const source = ref<ResourceSource | 'web' | 'zlibrary'>('web');
const zlibraryTasks = ref<{ keyword: string; status: string; error: boolean }[]>([]);
const bookStorage = ref<BookStorageSettings>();
const storageBusy = ref(false);
const storageError = ref('');
const webState = ref<WebResourceSearchState | null>(null);
interface CatalogGroup {
  id: string;
  keyword: string;
  page: number;
  items: BookResource[];
  hasNext: boolean;
  searching: boolean;
  error: string;
}
const catalogGroups = ref<CatalogGroup[]>([]);
const searching = ref(false);
const searched = ref(false);
const searchError = ref('');
const states = reactive<
  Record<string, { busy: boolean; error: string; result?: DownloadedResource }>
>({});
const addBook = ref<InstanceType<typeof AddBook>>();
let searchSequence = 0;
let pollTimer: ReturnType<typeof setTimeout>;

function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error
    ? cause.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
    : fallback;
}

function pollWebSearch(sequence: number) {
  clearTimeout(pollTimer);
  if (!webState.value || !['running', 'waiting'].includes(webState.value.status)) return;
  pollTimer = setTimeout(async () => {
    try {
      const state = await window.electron.library.getWebResourceSearch();
      if (sequence !== searchSequence || source.value !== 'web') return;
      webState.value = state;
      searching.value = state?.status === 'running';
      pollWebSearch(sequence);
    } catch (cause) {
      if (sequence !== searchSequence) return;
      searching.value = false;
      searchError.value = errorMessage(cause, '无法获取检索进度');
    }
  }, 700);
}

async function controlWebSearch(action: WebResourceAction) {
  try {
    webState.value = await window.electron.library.controlWebResourceSearch(action);
    searching.value = webState.value?.status === 'running';
    pollWebSearch(searchSequence);
  } catch (cause) {
    ElMessage.error(errorMessage(cause, '无法操作检索窗口'));
  }
}

async function openWebResource(url: string) {
  try {
    await window.electron.library.openWebResource(url);
  } catch (cause) {
    ElMessage.error(errorMessage(cause, '无法打开链接'));
  }
}

async function loadBookStorage(choose = false) {
  storageBusy.value = true;
  storageError.value = '';
  try {
    const result = choose
      ? await window.electron.library.chooseBookStorage(bookStorage.value?.directory)
      : await window.electron.library.getBookStorage();
    if (result) bookStorage.value = result;
  } catch (cause) {
    storageError.value = errorMessage(cause, '无法读取或设置书籍保存目录');
  } finally {
    storageBusy.value = false;
  }
}

async function markCollected(term: string) {
  try {
    await window.electron.library.removePendingBook(pendingIds.value[term]);
    delete pendingIds.value[term];
    ElMessage.success('已移出待收集');
  } catch (cause) {
    ElMessage.error(errorMessage(cause, '无法更新待收集'));
  }
}

function key(book: BookResource) {
  return `${book.source}:${book.id}`;
}

async function search() {
  const terms = keywords.value;
  if (!terms.length) {
    ElMessage.info('请输入书名或作者');
    return;
  }
  if (terms.length > 250) {
    ElMessage.info('每次最多搜索 250 本书，请减少书名后重试');
    return;
  }
  if (terms.some((term) => term.length > 100)) {
    ElMessage.info('每本书的书名或作者不得超过 100 字');
    return;
  }
  const sequence = ++searchSequence;
  clearTimeout(pollTimer);
  searching.value = true;
  searchError.value = '';
  catalogGroups.value = [];
  webState.value = null;
  zlibraryTasks.value = [];
  if (source.value === 'zlibrary') {
    zlibraryTasks.value = terms.map((term) => ({
      keyword: term,
      status: '等待启动',
      error: false,
    }));
    // 逐本打开，避免同时创建大量浏览器窗口。
    for (const task of zlibraryTasks.value) {
      if (sequence !== searchSequence) break;
      task.status = '正在启动浏览器';
      try {
        await window.electron.library.openZLibrary({
          keyword: task.keyword,
          pendingBookId: pendingIds.value[task.keyword],
        });
        task.status = '浏览器已启动，将尝试检索并下载 EPUB';
      } catch (cause) {
        task.status = errorMessage(cause, '无法启动检索');
        task.error = true;
      }
    }
    if (sequence === searchSequence) {
      searching.value = false;
      searched.value = true;
    }
    return;
  }
  if (source.value === 'web') {
    try {
      const state = await window.electron.library.startWebResourceSearch(terms);
      if (sequence !== searchSequence) return;
      webState.value = state;
      searching.value = state.status === 'running';
      pollWebSearch(sequence);
    } catch (cause) {
      if (sequence !== searchSequence) return;
      searching.value = false;
      searchError.value = errorMessage(cause, '网页检索失败');
    } finally {
      if (sequence === searchSequence) searched.value = true;
    }
    return;
  }
  const selectedSource = source.value;
  catalogGroups.value = terms.map((term, index) => ({
    id: `${sequence}:${index}`,
    keyword: term,
    page: 1,
    items: [],
    hasNext: false,
    searching: true,
    error: '',
  }));
  await Promise.all(
    catalogGroups.value.map((group) => searchCatalog(group, 1, selectedSource, sequence)),
  );
  if (sequence === searchSequence) {
    searching.value = false;
    searched.value = true;
  }
}

async function searchCatalog(
  group: CatalogGroup,
  nextPage: number,
  selectedSource: ResourceSource,
  sequence = searchSequence,
) {
  group.searching = true;
  group.error = '';
  try {
    const result = await window.electron.library.searchResources({
      source: selectedSource,
      keyword: group.keyword,
      page: nextPage,
    });
    if (sequence !== searchSequence) return;
    group.items = result.items;
    group.hasNext = result.hasNext;
    group.page = nextPage;
  } catch (cause) {
    if (sequence === searchSequence) group.error = errorMessage(cause, '搜索失败');
  } finally {
    if (sequence === searchSequence) group.searching = false;
  }
}

async function download(book: BookResource, term: string) {
  states[key(book)] = { busy: true, error: '' };
  const state = states[key(book)];
  try {
    state.result = await window.electron.library.downloadResource({
      source: book.source,
      id: book.id,
      pendingBookId: pendingIds.value[term],
    });
    ElMessage.success(
      state.result.pendingRemoved
        ? 'EPUB 已保存，已移出待收集'
        : state.result.reused
          ? '文件已在下载目录中'
          : 'EPUB 下载完成',
    );
    if (state.result.pendingRemoved) delete pendingIds.value[term];
  } catch (cause) {
    state.error = cause instanceof Error ? cause.message : '下载失败，请重试';
  } finally {
    state.busy = false;
  }
}

async function reveal(book: BookResource) {
  try {
    await window.electron.library.revealResource({ source: book.source, id: book.id });
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '无法打开目录');
  }
}

async function prepareImport(book: BookResource) {
  try {
    const metadata = await window.electron.library.prepareResourceImport({
      source: book.source,
      id: book.id,
    });
    await addBook.value?.prepareBook(metadata);
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '无法解析书籍');
  }
}

async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    ElMessage.success('链接信息已复制');
  } catch {
    ElMessage.error('复制失败，请从资源信息中手动复制链接');
  }
}

async function readRoute() {
  pendingIds.value = {};
  if (typeof route.query.pending === 'string') {
    try {
      const items = JSON.parse(route.query.pending);
      if (Array.isArray(items)) {
        for (const item of items) {
          if (
            item &&
            typeof item.keyword === 'string' &&
            typeof item.id === 'string' &&
            /^\d{1,32}$/.test(item.id)
          ) {
            pendingIds.value[item.keyword] = item.id;
          }
        }
      }
    } catch {
      searchError.value = '待收集检索信息无效，请返回待收集后重新查找';
      return;
    }
  }
  if (typeof route.query.keyword === 'string' && route.query.keyword) {
    keyword.value = route.query.keyword;
    await search();
    return;
  }
  const sequence = searchSequence;
  const state = await window.electron.library.getWebResourceSearch();
  if (sequence !== searchSequence || !state) return;
  webState.value = state;
  keyword.value = state.books.map((book) => book.keyword).join('\n');
  searched.value = true;
  searching.value = state.status === 'running';
  pollWebSearch(sequence);
}

async function changeSource() {
  ++searchSequence;
  clearTimeout(pollTimer);
  if (webState.value && ['running', 'waiting'].includes(webState.value.status)) {
    await controlWebSearch('cancel');
  }
  searching.value = false;
  searchError.value = '';
  catalogGroups.value = [];
  zlibraryTasks.value = [];
  webState.value = null;
}

watch(() => route.query.keyword, readRoute);
onMounted(() =>
  readRoute().catch((cause) => {
    searchError.value = errorMessage(cause, '无法读取检索状态');
  }),
);
watch(source, (value) => {
  if (value === 'zlibrary') void loadBookStorage();
});
onUnmounted(() => {
  ++searchSequence;
  clearTimeout(pollTimer);
});
</script>

<template>
  <section class="library-page resources-page">
    <h1>找书</h1>
    <form class="toolbar search-toolbar" @submit.prevent="search()">
      <el-input
        v-model="keyword"
        type="textarea"
        :autosize="{ minRows: 2, maxRows: 6 }"
        placeholder="输入书名或作者，每行一本"
        aria-describedby="search-input-hint"
        aria-label="书名或作者"
      />
      <el-select
        v-model="source"
        aria-label="资源来源"
        style="width: 190px; flex-shrink: 0"
        @change="changeSource"
      >
        <el-option label="网页检索" value="web" />
        <el-option label="Z-Library" value="zlibrary" />
        <el-option label="中文维基文库" value="wikisource" />
        <el-option label="Project Gutenberg" value="gutenberg" />
      </el-select>
      <el-button type="primary" native-type="submit" :loading="searching">搜索</el-button>
    </form>
    <div class="search-options">
      <span id="search-input-hint" class="muted" :class="{ 'error-text': keywords.length > 250 }">
        {{ keywords.length }} / 250 本
      </span>
    </div>
    <p v-if="source === 'zlibrary' && storageError" role="alert" class="error-text">
      {{ storageError }}
    </p>
    <p v-if="searchError" role="alert" class="error-text">
      {{ searchError }}
    </p>
    <section
      v-if="(source === 'web' || source === 'zlibrary') && Object.keys(pendingIds).length"
      class="entry-card"
    >
      <div v-for="(id, term) in pendingIds" :key="id" class="toolbar actions">
        <span>{{ term }}</span>
        <el-button size="small" @click="markCollected(String(term))">已下载，移出待收集</el-button>
      </div>
    </section>
    <template v-if="source === 'zlibrary'">
      <div v-if="zlibraryTasks.length" class="zlibrary-tasks" role="status">
        <div v-for="task in zlibraryTasks" :key="task.keyword" class="zlibrary-task">
          <strong>{{ task.keyword }}</strong>
          <span :class="task.error ? 'error-text' : 'muted'">{{ task.status }}</span>
        </div>
      </div>
    </template>
    <template v-else-if="source === 'web'">
      <WebResourceResults
        v-if="webState"
        :state="webState"
        @control="controlWebSearch"
        @open="openWebResource"
        @copy="copyLink"
      />
      <el-empty v-else-if="!searching && !searchError" description="输入书名，可一并填写作者" />
    </template>
    <template v-else>
      <el-empty v-if="!searched && !searching" description="从一本书或一位作者开始" />
      <component
        :is="catalogGroups.length > 1 ? 'details' : 'section'"
        v-for="group in catalogGroups"
        :key="group.id"
        :class="{ 'book-result-group': catalogGroups.length > 1 }"
      >
        <summary v-if="catalogGroups.length > 1">
          <strong>{{ group.keyword }}</strong>
          <span class="muted">{{
            group.searching
              ? '正在查询资源…'
              : group.error
                ? '搜索失败'
                : `${group.items.length} 个资源`
          }}</span>
        </summary>
        <p v-if="group.searching" role="status">正在查询资源…</p>
        <p v-else-if="group.error" role="alert" class="error-text">{{ group.error }}</p>
        <el-empty
          v-else-if="!group.items.length"
          description="没有找到可下载的作品，可尝试其他名称或来源"
        />
        <article v-for="book in group.items" :key="key(book)" class="entry-card">
          <div class="resource-title">
            <h2>{{ book.title }}</h2>
            <el-tag size="small">{{ book.language || '未标注语言' }}</el-tag>
          </div>
          <p>{{ book.author || '未标注作者' }}</p>
          <p class="muted">
            来源：{{ book.source === 'wikisource' ? '中文维基文库' : 'Project Gutenberg' }}
          </p>
          <details>
            <summary>资源信息与链接</summary>
            <p class="resource-url">来源页：{{ book.sourceUrl }}</p>
            <p class="resource-url">下载：{{ book.downloadUrl }}</p>
          </details>
          <div class="toolbar actions">
            <el-button
              type="primary"
              :loading="states[key(book)]?.busy"
              @click="download(book, group.keyword)"
            >
              {{ states[key(book)]?.result ? '检查已下载文件' : '下载 EPUB' }}
            </el-button>
            <el-button @click="copyLink(book.downloadUrl)">复制下载链接</el-button>
            <template v-if="states[key(book)]?.result">
              <el-button @click="reveal(book)">打开所在目录</el-button>
              <el-button @click="prepareImport(book)">导入 Yisu</el-button>
            </template>
          </div>
          <p v-if="states[key(book)]?.result" class="muted">
            {{ states[key(book)].result?.fileName }}
          </p>
          <p v-if="states[key(book)]?.error" role="alert" class="error-text">
            {{ states[key(book)].error }}
          </p>
        </article>
        <nav v-if="!group.searching" class="toolbar pagination" aria-label="搜索结果分页">
          <el-button
            :disabled="group.page === 1"
            @click="searchCatalog(group, group.page - 1, source)"
          >
            上一页
          </el-button>
          <span>第 {{ group.page }} 页</span>
          <el-button
            :disabled="!group.hasNext"
            @click="searchCatalog(group, group.page + 1, source)"
          >
            下一页
          </el-button>
        </nav>
      </component>
    </template>
    <footer class="resource-help muted">
      <p v-if="source === 'zlibrary'">
        首次使用或登录过期时，请在浏览器窗口完成登录或验证；多个匹配结果需手动选择。
      </p>
      <p v-if="source === 'zlibrary'">保存目录与“本地书籍”共用。</p>
      <p v-if="Object.keys(pendingIds).length">
        下载成功且书名、作者匹配后自动移出待收集；其他渠道下载可手动确认。
      </p>
      <RouterLink class="kindle-link" to="/resources/kindle-email">邮箱传输到 Kindle</RouterLink>
    </footer>
    <AddBook ref="addBook" />
  </section>
</template>

<style scoped>
@import '../styles/library.css';
.resources-page {
  display: flex;
  flex-direction: column;
  min-height: calc(100vh - 80px);
}
.search-options {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
.storage-directory {
  margin-left: auto;
  max-width: 65%;
  overflow-wrap: anywhere;
}
.zlibrary-task {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px solid var(--app-border);
}
.resource-help {
  margin-top: auto;
  padding-top: 40px;
  font-size: 12px;
  line-height: 1.7;
}
.resource-help p {
  margin: 4px 0;
}
.search-toolbar {
  align-items: flex-start;
  margin-bottom: 8px;
}
.search-toolbar .el-textarea {
  flex: 1;
  min-width: 240px;
}
.kindle-link {
  color: var(--app-accent);
  text-underline-offset: 3px;
}
.resource-title {
  display: flex;
  align-items: center;
  gap: 12px;
}
.resource-url {
  overflow-wrap: anywhere;
  font-size: 13px;
  color: var(--app-muted);
}
details {
  margin-bottom: 16px;
}
summary {
  cursor: pointer;
  color: var(--app-muted);
}
</style>

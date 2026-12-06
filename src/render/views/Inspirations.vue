<script setup lang="ts">
import type {
  GenerationKind,
  GenerationResult,
  InspirationEntry,
  Recommendation,
  SaveInspiration,
} from '../../interface/Library';
import { ElMessage, ElMessageBox } from 'element-plus';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import InspirationChat from '../components/InspirationChat.vue';
import InspirationPreview from '../components/InspirationPreview.vue';

const router = useRouter();
const chatVisible = ref(false);
const chatId = ref<number>();
function openChat(id?: number) {
  chatId.value = id;
  chatVisible.value = true;
}
const items = ref<InspirationEntry[]>([]);
const total = ref(0);
const page = ref(1);
const keyword = ref('');
const bookId = ref<number>();
const kind = ref<'' | 'excerpt' | 'idea'>('');
const books = ref<Array<{ id: number; title: string }>>([]);
const filterBooks = ref<Array<{ id: number; title: string }>>([]);
const layout = ref<'vertical' | 'horizontal'>('vertical');
watch(layout, (value) => {
  localStorage.setItem('yisu:inspiration-layout', value);
});
const availableBookIds = computed(() => new Set(books.value.map((book) => book.id)));
const selected = ref<InspirationEntry[]>([]);
const loading = ref(false);
const error = ref('');
const configured = ref(false);
const generationKind = ref<GenerationKind>('writing');
const generating = ref(false);
const generationError = ref('');
const result = ref<GenerationResult>();
const dialogVisible = ref(false);
const saving = ref(false);
const form = reactive<SaveInspiration>({ kind: 'idea', title: '', content: '', note: '' });
const draftKey = 'yisu:inspiration-draft:v1';
const baseline = ref('');
const draftError = ref('');
const recoveredDraft = ref<{ form: SaveInspiration; baseline: string }>();
const sourcePreview = ref<InspirationEntry>();
let hydrating = false;
const dirty = computed(() => JSON.stringify(form) !== baseline.value);

function persistDraft() {
  if (hydrating) return;
  try {
    if (dirty.value) {
      const draft = { form: { ...form }, baseline: baseline.value };
      localStorage.setItem(draftKey, JSON.stringify(draft));
      recoveredDraft.value = draft;
    } else {
      localStorage.removeItem(draftKey);
      recoveredDraft.value = undefined;
    }
    draftError.value = '';
  } catch {
    draftError.value = '本机草稿保存失败，请保持编辑窗口打开并保存内容';
  }
}
watch(form, persistDraft, { deep: true, flush: 'sync' });

function restoreDraft() {
  if (!recoveredDraft.value) return;
  hydrating = true;
  Object.assign(form, {
    id: undefined,
    bookId: null,
    sourceEntryIds: undefined,
    ...recoveredDraft.value.form,
  });
  baseline.value = recoveredDraft.value.baseline;
  hydrating = false;
  dialogVisible.value = true;
}

function discardDraft() {
  try {
    localStorage.removeItem(draftKey);
    recoveredDraft.value = undefined;
    dialogVisible.value = false;
    draftError.value = '';
  } catch {
    draftError.value = '无法清除本机草稿';
  }
}

async function showSource(id: number, snapshot?: InspirationEntry) {
  try {
    sourcePreview.value = snapshot || (await window.electron.library.getInspiration(id));
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '无法读取来源');
  }
}

function readSource(entry: InspirationEntry) {
  sourcePreview.value = undefined;
  router.push({
    name: 'ReaderView',
    params: { bookId: entry.bookId },
    query: { source: entry.id },
  });
}

function sourceLabel(id: number) {
  const source = result.value?.sources?.find((entry) => entry.id === id);
  return (
    source?.title ||
    (source?.bookTitle ? `《${source.bookTitle}》 · ${source.chapterTitle}` : `灵感 #${id}`)
  );
}
const selectedNames = computed(() =>
  selected.value.map((entry) => entry.title || entry.content.slice(0, 20)).join('、'),
);

async function load(nextPage = 1) {
  loading.value = true;
  error.value = '';
  page.value = nextPage;
  try {
    const data = await window.electron.library.listInspirations({
      page: nextPage,
      keyword: keyword.value,
      bookId: bookId.value,

      kind: kind.value || undefined,
    });
    items.value = data.items;
    total.value = data.total;
    filterBooks.value = data.books;
    if (bookId.value && !data.books.some((book) => book.id === bookId.value)) {
      bookId.value = undefined;
      await load();
      return;
    }
    if (!data.items.length && nextPage > 1) await load(nextPage - 1);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '无法加载灵感小簿';
  } finally {
    loading.value = false;
  }
}

function select(entry: InspirationEntry, checked: boolean) {
  if (checked) {
    if (selected.value.length === 30) {
      ElMessage.info('每次最多选择 30 条内容');
      return;
    }
    selected.value.push(entry);
  } else {
    selected.value = selected.value.filter((item) => item.id !== entry.id);
  }
}

function edit(entry?: InspirationEntry) {
  if (recoveredDraft.value) {
    restoreDraft();
    ElMessage.info('已恢复未保存的草稿，保存或丢弃后可编辑其他内容');
    return false;
  }
  hydrating = true;
  Object.assign(form, {
    id: entry?.id,
    kind: entry?.kind || 'idea',
    bookId: entry?.bookId ?? null,

    title: entry?.title || '',
    content: entry?.content || '',

    note: entry?.note || '',
    sourceEntryIds: entry?.sourceEntryIds || undefined,
  });
  baseline.value = JSON.stringify(form);
  hydrating = false;
  dialogVisible.value = true;
  return true;
}

async function save() {
  saving.value = true;
  const snapshot = {
    ...form,
    sourceEntryIds: form.sourceEntryIds ? [...form.sourceEntryIds] : undefined,
  };
  const submitted = JSON.stringify(snapshot);
  try {
    const saved = await window.electron.library.saveInspiration(snapshot);
    const index = selected.value.findIndex((entry) => entry.id === saved.id);
    if (index !== -1) selected.value[index] = saved;
    const unchanged = JSON.stringify(form) === submitted;
    hydrating = true;
    form.id = saved.id;
    baseline.value = JSON.stringify({ ...snapshot, id: saved.id });
    hydrating = false;
    persistDraft();
    if (unchanged) dialogVisible.value = false;
    await load(page.value);
    ElMessage.success(unchanged ? '已保存' : '已保存提交时的内容，后续编辑保留在草稿中');
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '保存失败');
  } finally {
    saving.value = false;
  }
}

async function remove(entry: InspirationEntry) {
  try {
    await ElMessageBox.confirm('删除后无法恢复，确定删除这条内容？', '删除灵感', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  try {
    await window.electron.library.deleteInspiration(entry.id);
    selected.value = selected.value.filter((item) => item.id !== entry.id);
    await load(page.value);
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '删除失败');
  }
}

async function generate() {
  generating.value = true;
  generationError.value = '';
  try {
    result.value = await window.electron.library.generate({
      kind: generationKind.value,
      entryIds: selected.value.map((entry) => entry.id),
    });
  } catch (cause) {
    generationError.value = cause instanceof Error ? cause.message : '生成失败';
  } finally {
    generating.value = false;
  }
}

function saveRecommendation(item: Recommendation) {
  if (!edit()) return;
  form.title = item.title;
  form.content = [
    item.author && `作者：${item.author}`,
    item.reason,
    ...item.outline.map((line) => `• ${line}`),
  ]
    .filter(Boolean)
    .join('\n\n');
  form.note = `AI 生成，参考灵感编号：${item.entryIds.join('、')}`;
  form.sourceEntryIds = [...item.entryIds];
}

function searchBook(item: Recommendation) {
  router.push({ name: 'resources', query: { keyword: item.title } });
}

onMounted(async () => {
  try {
    if (localStorage.getItem('yisu:inspiration-layout') === 'horizontal')
      layout.value = 'horizontal';
    const stored = localStorage.getItem(draftKey);
    if (stored) {
      const draft = JSON.parse(stored);
      if (
        draft &&
        ['idea', 'excerpt'].includes(draft.form?.kind) &&
        typeof draft.form.content === 'string' &&
        typeof draft.baseline === 'string'
      ) {
        recoveredDraft.value = draft;
      } else {
        draftError.value = '本机草稿格式无效，请丢弃后重新记录';
      }
    }
  } catch {
    draftError.value = '无法读取本机草稿';
  }
  await load();
  try {
    const [status, list] = await Promise.all([
      window.electron.library.aiStatus(),
      window.electron.book.listBookDisplay(),
    ]);
    configured.value = status.configured;
    books.value = list.map((book) => ({ id: Number(book.id), title: book.title }));
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '无法读取配置');
  }
});
</script>

<template>
  <section class="library-page inspirations-page" :class="`layout-${layout}`">
    <div class="page-heading">
      <h1>灵感小簿</h1>
      <div class="heading-actions">
        <el-radio-group v-model="layout" aria-label="素材与生成结果布局" size="small">
          <el-radio-button value="vertical">上下排布</el-radio-button>
          <el-radio-button value="horizontal">左右排布</el-radio-button>
        </el-radio-group>
        <el-button type="primary" @click="edit()">记录灵感</el-button>
      </div>
    </div>
    <div v-if="recoveredDraft && !dialogVisible" class="draft-banner" role="status">
      有未保存的灵感草稿。
      <el-button text @click="restoreDraft">恢复草稿</el-button>
      <el-button text @click="discardDraft">丢弃草稿</el-button>
    </div>
    <p v-if="draftError" role="alert" class="error-text">{{ draftError }}</p>
    <div class="inspiration-workspace">
      <section class="materials-section" aria-label="选取素材">
        <h2>选取素材</h2>
        <form class="toolbar" @submit.prevent="load()">
          <el-input
            v-model="keyword"
            placeholder="搜索摘录、灵感或备注"
            maxlength="100"
            clearable
            aria-label="搜索灵感"
          />
          <el-select
            v-model="bookId"
            clearable
            placeholder="全部书籍"
            aria-label="按书籍筛选"
            style="width: 190px; flex-shrink: 0"
          >
            <el-option
              v-for="book in filterBooks"
              :key="book.id"
              :label="book.title"
              :value="book.id"
            />
          </el-select>
          <el-select
            v-model="kind"
            placeholder="全部内容"
            aria-label="内容类型"
            style="width: 130px; flex-shrink: 0"
          >
            <el-option label="全部内容" value="" /><el-option
              label="阅读摘录"
              value="excerpt"
            /><el-option label="独立灵感" value="idea" />
          </el-select>
          <el-button native-type="submit" :loading="loading">查询</el-button>
        </form>
        <p v-if="error" role="alert" class="error-text">{{ error }}</p>
        <p v-if="loading" role="status">正在加载…</p>
        <el-empty
          v-else-if="!error && !items.length"
          description="阅读时收藏一段文字，或记录一个想法"
        />
        <article v-for="entry in items" :key="entry.id" class="entry-card">
          <div class="page-heading">
            <el-checkbox
              :model-value="selected.some((item) => item.id === entry.id)"
              :disabled="generating"
              @change="select(entry, Boolean($event))"
            >
              加入 AI 素材
            </el-checkbox>
            <el-tag size="small" :type="entry.kind === 'excerpt' ? 'info' : 'success'">
              {{ entry.kind === 'excerpt' ? '阅读摘录' : '独立灵感' }}
            </el-tag>
          </div>
          <h2 v-if="entry.title">{{ entry.title }}</h2>
          <p v-if="entry.bookTitle" class="muted">
            {{ entry.kind === 'idea' ? '关联书籍：' : '' }}《{{ entry.bookTitle }}》
            <span v-if="entry.author"> · {{ entry.author }}</span>
            <span v-if="entry.chapterTitle"> · {{ entry.chapterTitle }}</span>
          </p>
          <InspirationPreview :content="entry.content" :title="entry.title || '灵感详情'" />
          <p v-if="entry.note" class="entry-note">{{ entry.note }}</p>
          <div v-if="entry.sourceEntryIds?.length" class="source-links">
            <span class="muted">来源灵感：</span>
            <el-button v-for="id in entry.sourceEntryIds" :key="id" text @click="showSource(id)">
              #{{ id }}
            </el-button>
          </div>
          <div class="page-heading">
            <small class="muted">{{ new Date(entry.createdAt).toLocaleString() }}</small>
            <div>
              <el-button
                v-if="entry.kind === 'excerpt' && availableBookIds.has(entry.bookId!)"
                text
                @click="readSource(entry)"
              >
                回到原文
              </el-button>
              <el-button text @click="edit(entry)">
                {{ entry.kind === 'excerpt' ? '编辑备注' : '编辑' }}
              </el-button>
              <el-button text type="danger" @click="remove(entry)">删除</el-button>
            </div>
          </div>
        </article>
        <nav v-if="total > 20" class="toolbar pagination" aria-label="灵感分页">
          <el-button :disabled="page === 1 || loading" @click="load(page - 1)">上一页</el-button>
          <span>第 {{ page }} 页 · 共 {{ total }} 条</span>
          <el-button :disabled="page * 20 >= total || loading" @click="load(page + 1)">
            下一页
          </el-button>
        </nav>
      </section>
      <section class="ai-section" aria-label="生成灵感">
        <h2>从收藏中发现新方向</h2>
        <p v-if="!configured" class="muted">
          AI 尚未配置，请在主进程环境中设置 DASHSCOPE_API_KEY 后重启应用。
        </p>
        <p v-else class="muted">仅将勾选的内容发送给 AI。已选择 {{ selected.length }} 条。</p>
        <p v-if="selected.length" class="selected-names">{{ selectedNames }}</p>
        <div class="toolbar">
          <el-select
            v-model="generationKind"
            aria-label="AI 生成类型"
            style="width: 180px"
            :disabled="generating"
          >
            <el-option label="写作构思" value="writing" /><el-option
              label="阅读探索"
              value="reading"
            /><el-option label="推荐书单" value="books" />
          </el-select>
          <el-button
            type="primary"
            :loading="generating"
            :disabled="!configured || !selected.length"
            @click="generate"
          >
            生成推荐
          </el-button>
          <el-button :disabled="generating" @click="openChat()">交流池</el-button>
          <el-button :disabled="generating || !selected.length" @click="selected = []">
            清空选择
          </el-button>
        </div>
        <el-button v-if="result?.conversationId" text @click="openChat(result.conversationId)">
          继续交流这次推荐
        </el-button>
        <p v-if="generationError" role="alert" class="error-text">{{ generationError }}</p>
        <article v-for="(item, index) in result?.items || []" :key="index" class="entry-card">
          <el-tag size="small" type="info">AI 推荐</el-tag>
          <h3>{{ item.title }}</h3>
          <p v-if="item.author">{{ item.author }}</p>
          <p>{{ item.reason }}</p>
          <ul v-if="item.outline.length">
            <li v-for="line in item.outline" :key="line">{{ line }}</li>
          </ul>
          <div class="source-links">
            <span class="muted">关联灵感：</span>
            <el-button
              v-for="id in item.entryIds"
              :key="id"
              text
              @click="
                showSource(
                  id,
                  result?.sources?.find((entry) => entry.id === id),
                )
              "
            >
              {{ sourceLabel(id) }}
            </el-button>
          </div>
          <el-button @click="saveRecommendation(item)">保存为独立灵感</el-button>
          <el-button v-if="result?.kind === 'books'" @click="searchBook(item)">查找资源</el-button>
        </article>
      </section>
    </div>
    <InspirationChat
      v-model="chatVisible"
      :conversation-id="chatId"
      :initial-entry-ids="selected.map((entry) => entry.id)"
    />
    <el-dialog
      v-model="dialogVisible"
      :title="form.kind === 'excerpt' ? '编辑摘录备注' : '记录灵感'"
      width="620px"
      :close-on-click-modal="!saving"
      :close-on-press-escape="!saving"
      :show-close="!saving"
    >
      <el-form label-position="top">
        <p role="status" class="muted">
          {{
            saving ? '正在保存提交的内容…' : dirty ? '未保存的编辑已保留为本机草稿' : '内容已保存'
          }}
        </p>
        <el-form-item v-if="form.kind === 'idea'" label="标题">
          <el-input v-model="form.title" maxlength="255" />
        </el-form-item>
        <el-form-item v-if="form.kind === 'idea'" label="关联书籍">
          <el-select
            v-model="form.bookId"
            filterable
            clearable
            :value-on-clear="null"
            placeholder="可选择书库中的书籍"
            aria-label="灵感关联书籍"
          >
            <el-option v-for="book in books" :key="book.id" :label="book.title" :value="book.id" />
            <el-option
              v-if="form.bookId && !availableBookIds.has(form.bookId)"
              :value="form.bookId"
              label="原关联书籍（已不在书库，可清除或重新选择）"
              disabled
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="form.kind === 'excerpt' ? '摘录原文' : '灵感内容'">
          <el-input
            v-model="form.content"
            type="textarea"
            :rows="7"
            maxlength="10000"
            :readonly="form.kind === 'excerpt'"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.note" type="textarea" :rows="3" maxlength="10000" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog
      :model-value="Boolean(sourcePreview)"
      title="来源灵感"
      width="620px"
      @update:model-value="sourcePreview = undefined"
    >
      <template v-if="sourcePreview">
        <h3>{{ sourcePreview.title || sourcePreview.chapterTitle }}</h3>
        <p v-if="sourcePreview.bookTitle" class="muted">
          《{{ sourcePreview.bookTitle }}》 · {{ sourcePreview.author }}
        </p>
        <p class="entry-content">{{ sourcePreview.content }}</p>
        <p class="entry-note">{{ sourcePreview.note }}</p>
        <el-button
          v-if="sourcePreview.kind === 'excerpt' && availableBookIds.has(sourcePreview.bookId!)"
          type="primary"
          @click="readSource(sourcePreview)"
        >
          回到原文
        </el-button>
      </template>
    </el-dialog>
  </section>
</template>

<style scoped>
@import '../styles/library.css';
.inspirations-page.layout-horizontal {
  max-width: 1500px;
}
.heading-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.inspiration-workspace > section {
  min-width: 0;
}
.layout-horizontal .inspiration-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 24px;
  margin-top: 20px;
  align-items: start;
}
.layout-horizontal .ai-section {
  margin-top: 0;
  padding: 0 0 0 24px;
  border-top: 0;
  border-left: 1px solid var(--app-border);
}
.layout-horizontal .toolbar {
  flex-wrap: wrap;
}
.layout-horizontal .toolbar > .el-input {
  flex-basis: 100%;
}
.entry-card {
  min-width: 0;
  overflow-wrap: anywhere;
}
.entry-content,
.entry-note {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.8;
}
.entry-note {
  border-left: 3px solid var(--app-border);
  padding-left: 14px;
  color: var(--app-muted);
}
.ai-section {
  margin-top: 32px;
  padding-top: 16px;
  border-top: 1px solid var(--app-border);
}
.selected-names {
  color: var(--app-muted);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.draft-banner {
  padding: 10px 14px;
  margin-bottom: 16px;
  background: var(--app-soft);
  border-radius: 6px;
}
.source-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-bottom: 12px;
}
.source-links :deep(.el-button) {
  min-width: 0;
  max-width: 100%;
  height: auto;
  margin-left: 0;
  padding: 6px 10px;
  text-align: left;
  white-space: normal;
}
.source-links :deep(.el-button > span) {
  min-width: 0;
  display: block;
  overflow-wrap: anywhere;
  white-space: normal;
  line-height: 1.6;
}
@media (max-width: 1000px) {
  .layout-horizontal .inspiration-workspace {
    display: block;
  }
  .layout-horizontal .ai-section {
    margin-top: 32px;
    padding: 16px 0 0;
    border-left: 0;
    border-top: 1px solid var(--app-border);
  }
}
@media (max-width: 600px) {
  .inspirations-page > .page-heading {
    flex-wrap: wrap;
  }
}
</style>

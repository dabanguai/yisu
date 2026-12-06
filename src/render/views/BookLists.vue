<script setup lang="ts">
import type { RecommendedBook } from '../../interface/Library';
import { ElConfigProvider } from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import BookCover from '../components/BookCover.vue';
import BookSelectionDialog from '../components/BookSelectionDialog.vue';

const router = useRouter();
const tab = ref<'recommendations' | 'pending'>('recommendations');
const lists = ref<{ id: string; name: string; total: number }[]>([]);
const listId = ref('');
const page = ref(1);
const pageSize = ref(20);
const grid = ref<{ $el: HTMLElement }>();
let gridObserver: ResizeObserver;
const total = ref(0);
const books = ref<RecommendedBook[]>([]);
const pending = ref<RecommendedBook[]>([]);
const selected = ref<string[]>([]);
const loading = ref(false);
const saving = ref(false);
const error = ref('');
const notice = ref('');
const current = computed(() => (tab.value === 'pending' ? pending.value : books.value));
const pendingIds = computed(() => new Set(pending.value.map((book) => book.id)));
const chosen = computed(() => current.value.filter((book) => selected.value.includes(book.id)));

function updatePageSize() {
  const columns = getComputedStyle(grid.value!.$el).gridTemplateColumns.split(' ').length;
  // 每页至少展示 20 本，并按当前列数补齐整行；书单末页保留实际余数。
  const size = Math.ceil(20 / columns) * columns;
  if (size === pageSize.value) return;
  pageSize.value = size;
  page.value = 1;
  if (tab.value === 'recommendations' && listId.value) void loadBooks();
}

function message(cause: unknown) {
  return cause instanceof Error
    ? cause.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
    : '操作失败，请重试';
}

async function loadBooks() {
  if (!listId.value) return;
  const input = { id: listId.value, page: page.value, pageSize: pageSize.value };
  const isCurrent = () =>
    input.id === listId.value && input.page === page.value && input.pageSize === pageSize.value;
  loading.value = true;
  error.value = '';
  selected.value = [];
  try {
    const result = await window.electron.library.getRecommendedBooks(input);
    if (!isCurrent()) return;
    books.value = result.items;
    total.value = result.total;
  } catch (cause) {
    if (!isCurrent()) return;
    books.value = [];
    error.value = message(cause);
  } finally {
    if (isCurrent()) loading.value = false;
  }
}

async function load() {
  loading.value = true;
  error.value = '';
  selected.value = [];
  try {
    if (tab.value === 'pending') {
      pending.value = await window.electron.library.listPendingBooks();
    } else {
      lists.value = await window.electron.library.listBookRecommendations();
      listId.value = lists.value[0]?.id || '';
      page.value = 1;
      await loadBooks();
    }
  } catch (cause) {
    error.value = message(cause);
  } finally {
    loading.value = false;
  }
}

async function add() {
  saving.value = true;
  error.value = '';
  notice.value = '';
  try {
    await window.electron.library.addPendingBooks(chosen.value.map((book) => ({ ...book })));
    pending.value = await window.electron.library.listPendingBooks();
    notice.value = '所选书籍已加入待收集';
    selected.value = [];
  } catch (cause) {
    error.value = message(cause);
  } finally {
    saving.value = false;
  }
}

async function remove(id: string) {
  saving.value = true;
  error.value = '';
  try {
    await window.electron.library.removePendingBook(id);
    pending.value = pending.value.filter((book) => book.id !== id);
    selected.value = selected.value.filter((value) => value !== id);
  } catch (cause) {
    error.value = message(cause);
  } finally {
    saving.value = false;
  }
}

async function search() {
  const targets = selected.value.length ? chosen.value : pending.value;
  await router.push({
    path: '/resources',
    query: {
      keyword: targets.map((book) => `${book.title} ${book.author}`.trim()).join('\n'),
      pending: JSON.stringify(
        targets.map((book) => ({ id: book.id, keyword: `${book.title} ${book.author}`.trim() })),
      ),
    },
  });
}

onMounted(async () => {
  updatePageSize();
  gridObserver = new ResizeObserver(updatePageSize);
  gridObserver.observe(grid.value!.$el);
  // 推荐接口与本机集合独立加载，接口不可用时仍可查看待收集。
  await load();
  try {
    pending.value = await window.electron.library.listPendingBooks();
  } catch (cause) {
    error.value = message(cause);
  }
});

onUnmounted(() => gridObserver.disconnect());
</script>

<template>
  <article class="library-page book-lists">
    <header class="page-heading">
      <h1>书单推荐</h1>
      <el-button :loading="loading" :disabled="saving" @click="load">刷新</el-button>
    </header>
    <div class="toolbar" role="group" aria-label="书单分类">
      <el-button
        :type="tab === 'recommendations' ? 'primary' : 'default'"
        :disabled="loading || saving"
        @click="
          tab = 'recommendations';
          load();
        "
      >
        豆瓣书单
      </el-button>
      <el-button
        :type="tab === 'pending' ? 'primary' : 'default'"
        :disabled="loading || saving"
        @click="
          tab = 'pending';
          load();
        "
      >
        待收集（{{ pending.length }}）
      </el-button>
    </div>
    <div v-if="tab === 'recommendations' && lists.length" class="toolbar">
      <el-select
        v-model="listId"
        :disabled="loading || saving"
        aria-label="选择豆瓣书单"
        @change="
          page = 1;
          loadBooks();
        "
      >
        <el-option v-for="list in lists" :key="list.id" :label="list.name" :value="list.id" />
      </el-select>
      <el-button
        type="primary"
        :disabled="!chosen.length || loading || saving"
        :loading="saving"
        @click="add"
      >
        加入待收集（{{ chosen.length }}）
      </el-button>
    </div>
    <div class="toolbar actions">
      <BookSelectionDialog v-model="selected" :items="current" :disabled="loading || saving" />
      <el-button
        :disabled="loading || saving || !current.length"
        @click="selected = current.map((book) => book.id)"
      >
        选择{{ tab === 'pending' ? '全部' : '本页' }}
      </el-button>
      <el-button :disabled="loading || saving || !selected.length" @click="selected = []">
        取消选择
      </el-button>
      <el-button
        v-if="tab === 'pending'"
        type="primary"
        :disabled="loading || saving || !pending.length"
        @click="search"
      >
        {{ selected.length ? `查找所选 ${selected.length} 本的资源` : '查找全部资源' }}
      </el-button>
    </div>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
    <p v-if="notice" role="status">{{ notice }}</p>
    <p v-if="loading" role="status">正在加载书单…</p>
    <el-empty
      v-else-if="!current.length && !error"
      :description="tab === 'pending' ? '还没有待收集书籍' : '暂无可用书单'"
    />
    <el-checkbox-group
      ref="grid"
      v-model="selected"
      class="recommendation-grid"
      :aria-busy="loading"
    >
      <article v-for="book in current" :key="book.id" class="entry-card recommendation-card">
        <el-checkbox :value="book.id" :disabled="loading || saving">
          选择《{{ book.title }}》
        </el-checkbox>
        <BookCover :title="book.title" :author="book.author" :src="book.cover" />
        <strong>{{ book.title }}</strong>
        <span class="muted">{{ book.author }}</span>
        <span class="muted">{{ book.rating === null ? '暂无评分' : `豆瓣 ${book.rating}` }}</span>
        <p v-if="tab === 'recommendations' && pendingIds.has(book.id)" class="muted">
          已加入待收集
        </p>
        <el-button v-if="tab === 'pending'" :disabled="saving || loading" @click="remove(book.id)">
          移出待收集
        </el-button>
      </article>
    </el-checkbox-group>
    <ElConfigProvider :locale="zhCn">
      <el-pagination
        v-if="tab === 'recommendations' && total > pageSize"
        v-model:current-page="page"
        :disabled="loading || saving"
        :page-size="pageSize"
        :total="total"
        layout="prev, pager, next, jumper"
        class="pagination"
        @current-change="loadBooks"
      />
    </ElConfigProvider>
  </article>
</template>

<style scoped>
@import '../styles/library.css';

.toolbar .el-select {
  width: 280px;
}
.recommendation-grid {
  font-size: 14px;
  line-height: 1.5;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 20px;
}
.recommendation-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
  margin: 0;
}
.recommendation-card :deep(.book-cover-frame) {
  align-self: center;
}
.recommendation-card :deep(.el-checkbox) {
  max-width: 100%;
}
.recommendation-card :deep(.el-checkbox__label) {
  overflow: hidden;
  text-overflow: ellipsis;
}
.recommendation-card strong {
  overflow-wrap: anywhere;
}
.pagination {
  margin-top: 24px;
  flex-wrap: wrap;
  row-gap: 12px;
}
</style>

<script setup lang="ts">
import type { LocalBook, LocalBookPage } from '../../interface/Library';
import { ElMessageBox } from 'element-plus';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AddBook from '../components/AddBook.vue';
import BookCover from '../components/BookCover.vue';

const router = useRouter();
const page = ref<LocalBookPage>({ directory: '', items: [] });
const directories = ref<string[]>([]);
const selectedDirectory = ref('');
const keyword = ref('');
const loading = ref(false);
const opening = ref(false);
const error = ref('');
const addBook = ref<InstanceType<typeof AddBook>>();
const visible = computed(() =>
  page.value.items.filter((book) =>
    `${book.title} ${book.author} ${book.fileName}`
      .toLowerCase()
      .includes(keyword.value.toLowerCase()),
  ),
);

function message(cause: unknown) {
  return cause instanceof Error
    ? cause.message.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
    : '操作失败，请重试';
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const storage = await window.electron.library.getBookStorage();
    directories.value = storage.directories;
    if (!directories.value.includes(selectedDirectory.value))
      selectedDirectory.value = storage.directory;
    page.value = await window.electron.library.listLocalBooks(selectedDirectory.value);
  } catch (cause) {
    error.value = message(cause);
  } finally {
    loading.value = false;
  }
}

async function open(book: LocalBook) {
  if (book.bookId) {
    await router.push(`/reader/${book.bookId}`);
    return;
  }
  if (
    (await ElMessageBox.confirm(`《${book.title}》尚未导入。是否导入一粟？`, '导入书籍', {
      confirmButtonText: '导入一粟',

      cancelButtonText: '取消',
    }).then(
      () => true,
      () => false,
    )) === false
  ) {
    return;
  }
  opening.value = true;
  error.value = '';
  try {
    const metadata = await window.electron.library.prepareLocalBookImport(
      book.fileName,
      page.value.directory,
    );
    await addBook.value?.prepareBook(metadata);
  } catch (cause) {
    error.value = message(cause);
  } finally {
    opening.value = false;
  }
}

onMounted(load);
</script>

<template>
  <article class="library-page local-books">
    <header class="local-heading">
      <div class="heading-copy">
        <h1>本地书籍</h1>
        <p class="muted">陈列保存目录及子目录中的 EPUB、TXT、PDF。</p>
      </div>
      <div class="heading-actions">
        <RouterLink to="/setting">更改保存路径</RouterLink>
        <el-button :loading="loading" :disabled="opening" @click="load">刷新目录</el-button>
      </div>
    </header>
    <div class="local-toolbar">
      <div class="directory-field">
        <span class="muted">保存目录</span>
        <el-select
          v-model="selectedDirectory"
          class="storage-selector"
          aria-label="书籍保存目录"
          :disabled="loading || opening"
          @change="load"
        >
          <el-option
            v-for="directory in directories"
            :key="directory"
            :value="directory"
            :label="directory"
          />
        </el-select>
      </div>
      <el-input
        v-model="keyword"
        clearable
        placeholder="搜索书名、作者或文件名"
        aria-label="搜索本地书籍"
      />
    </div>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
    <p v-if="loading" role="status">正在读取书籍和封面…</p>
    <el-empty
      v-else-if="!visible.length && !error"
      :description="keyword ? '没有匹配的书籍' : '保存目录中暂无书籍'"
    />
    <div class="local-grid" :aria-busy="loading">
      <article v-for="book in visible" :key="book.fileName" class="local-card">
        <button
          class="open-book"
          :disabled="opening || loading || Boolean(book.error)"
          :aria-label="`打开《${book.title}》`"
          @click="open(book)"
        >
          <BookCover :title="book.title" :author="book.author" :src="book.cover" />
          <strong>{{ book.title }}</strong>
        </button>
        <span class="muted">{{ book.author || '未知作者' }}</span>
        <small class="muted" :title="book.fileName">{{ book.fileName }}</small>
        <p class="muted">
          {{ book.bookId ? '已导入一粟' : '未导入' }} · {{ (book.size / 1_000_000).toFixed(2) }} MB
        </p>
        <p v-if="book.error" class="error-text">{{ book.error }}</p>
      </article>
    </div>
    <AddBook ref="addBook" @imported="load" />
  </article>
</template>

<style scoped>
@import '../styles/library.css';

.local-books {
  container-type: inline-size;
}
.local-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}
.heading-copy {
  min-width: 0;
}
.heading-copy h1 {
  margin: 0;
  line-height: 1.4;
}
.heading-copy p {
  margin: 6px 0 0;
  line-height: 1.5;
}
.heading-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  gap: 16px;
}
.heading-actions a {
  font-size: 14px;
  white-space: nowrap;
}
.local-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(240px, 2fr);
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}
.directory-field {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.directory-field > span {
  flex-shrink: 0;
}
.storage-selector {
  width: 100%;
  min-width: 0;
}
@container (max-width: 680px) {
  .local-heading {
    flex-direction: column;
    gap: 12px;
  }
  .local-toolbar {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
}
.local-grid {
  font-size: 14px;
  line-height: 1.5;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 24px;
}
.local-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 16px;
  background: var(--app-surface);
  border: 1px solid var(--app-border);
  border-radius: 6px;
}
.open-book {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
  padding: 8px 0;
}
.open-book:disabled {
  cursor: default;
  opacity: 0.6;
}
.open-book:focus-visible {
  outline: 2px solid var(--app-text);
  outline-offset: 4px;
}
.open-book strong {
  align-self: stretch;
  text-align: left;
  overflow-wrap: anywhere;
}
.local-card small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>

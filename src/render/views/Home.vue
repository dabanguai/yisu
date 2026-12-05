<script lang="ts" setup>
import type { BookDisplayVo } from '../../api/Vo/book';
import type { ShelfItem } from '../../interface/Book';
// 动态导入特定图标
import { DocumentAdd } from '@element-plus/icons-vue';
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { listBookDisplay } from '../api/book';
import AddBook from '../components/AddBook.vue';
import BookCover from '../components/BookCover.vue';

const latestRead = ref<BookDisplayVo[]>();
const latestReadBookInfo = ref<BookDisplayVo[]>();
const shelves = ref<ShelfItem[]>([]);
const addBookRef = ref<typeof AddBook>();
const router = useRouter();
ref<number>();

async function getLatestRead() {
  try {
    [latestRead.value, shelves.value] = await Promise.all([
      listBookDisplay(),
      window.electron.book.listShelves(),
    ]);
  } catch (error) {
    console.error('获取最近阅读列表失败:', error);
  }
}

async function openUploadBookDialog() {
  addBookRef.value?.handleBookAdd();
}

async function submitForm() {
  await getLatestRead();
}

// 监听 latestRead 的变化，更新 latestReadBookInfo
watch(latestRead, (newVal) => {
  if (newVal) {
    latestReadBookInfo.value = newVal;
  }
});

onMounted(() => {
  getLatestRead();
});
</script>

<template class="home-common-box">
  <el-row :gutter="20">
    <span class="shelf-name">最近阅读</span>
    <el-button text class="manage-shelves" @click="router.push('/shelf/all')">
      管理书架与分类
    </el-button>
  </el-row>
  <el-row :gutter="20">
    <el-scrollbar>
      <div class="scrollbar-flex-content">
        <div v-for="book in latestReadBookInfo" :key="book.id">
          <router-link
            class="scrollbar-item"
            :to="{ name: 'ReaderView', params: { bookId: book.id } }"
            :title="book.title"
            :aria-label="`阅读《${book.title}》`"
          >
            <BookCover :title="book.title" :src="book.coverImg" :author="book.authorName" />
            <el-text class="title" :title="book.title">{{ book.title }}</el-text>
          </router-link>
        </div>
      </div>
    </el-scrollbar>
  </el-row>
  <el-divider />
  <template v-for="shelf in shelves" :key="shelf.id">
    <el-row :gutter="20">
      <el-button text @click="router.push(`/shelf/${shelf.id}`)">
        {{ shelf.name }} ·
        {{ latestRead?.filter((book) => book.shelfId === shelf.id).length || 0 }} 本
      </el-button>
    </el-row>
    <el-divider />
  </template>
  <div class="doc-add-btn" @click="openUploadBookDialog">
    <DocumentAdd />
    <span>导入</span>
  </div>
  <AddBook ref="addBookRef" @imported="submitForm" />
</template>

<style scoped>
.home-common-box {
  margin: 100px;
}
.manage-shelves {
  margin-left: auto;
}
.el-row {
  margin-bottom: 20px;
}

.el-row:last-child {
  margin-bottom: 0;
}

.el-col {
  border-radius: 4px;
}

.grid-content {
  border-radius: 4px;
  min-height: 36px;
}

.ct-scrollbar {
  display: flex;
}

.el-divider {
  margin-top: -2vh;
}

.shelf-name {
  font-size: 16px;
  display: flex;
  justify-content: flex-start;
  margin-left: 1vw;
}

.scrollbar-flex-content {
  display: flex;
  justify-content: flex-start;
  width: fit-content;
  margin-bottom: 2.5vh;
  padding-top: 12px;
}

.title {
  font-size: 13px;
  margin-top: 18px;
  width: 100%;
  overflow: hidden;
  text-align: left;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow-wrap: anywhere;
}

.scrollbar-item {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  width: 132px;
  margin: 10px 15px 20px; /* 调整间距 */
  border-radius: 8px;
  padding: 8px;
  color: inherit;
  text-decoration: none;
  cursor: pointer;
}

.scrollbar-item:hover .title,
.scrollbar-item:focus-visible .title {
  color: var(--app-accent);
}

.scrollbar-item:focus-visible {
  outline: 2px solid var(--app-accent);
  outline-offset: 4px;
}

.scrollbar-item:hover :deep(.book-cover-frame),
.scrollbar-item:focus-visible :deep(.book-cover-frame) {
  transform: translateY(-4px) rotate(-1deg);
}

.doc-add-btn {
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: center;
  position: relative;
  top: 2%;
  font-size: 21px;
  color: var(--el-color-primary);
  cursor: pointer;
  width: fit-content;
  padding: 10px;
}

.doc-add-btn .el-icon {
  font-size: 24px; /* 图标大小 */
  margin-bottom: 5px; /* 图标与文字间距 */
}

.doc-add-btn span {
  font-size: 15px;
}

@media (prefers-reduced-motion: reduce) {
  .scrollbar-item:hover :deep(.book-cover-frame),
  .scrollbar-item:focus-visible :deep(.book-cover-frame) {
    transform: none;
  }
}
</style>

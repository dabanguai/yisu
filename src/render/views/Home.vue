<script lang="ts" setup>
import type { BookDisplayVo } from '../../api/Vo/book';
// 动态导入特定图标
import { DocumentAdd } from '@element-plus/icons-vue';
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { getBooKPath, listBookDisplay } from '../api/book';
import AddBook from '../components/AddBook.vue';

const latestRead = ref<BookDisplayVo[]>();
const latestReadBookInfo = ref<BookDisplayVo[]>();
const addBookRef = ref<typeof AddBook>();
const router = useRouter();
ref<number>();

async function getLatestRead() {
  try {
    latestRead.value = await listBookDisplay();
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

async function goRead(bookId: string) {
  // 获取书籍信息
  const bookPath = await getBooKPath(Number(bookId));
  await router.push({
    name: 'ReaderView',
    params: { bookId: Number(bookId), bookPath },
  });
}

// 监听 latestRead 的变化，更新 latestReadBookInfo
watch(latestRead, (newVal) => {
  if (newVal) {
    latestReadBookInfo.value = newVal.map((book: BookDisplayVo) => ({
      id: book.id,
      title: book.title,
      coverImg: book.coverImg,
    }));
  }
});

onMounted(() => {
  getLatestRead();
});
</script>

<template class="home-common-box">
  <el-row :gutter="20">
    <span class="shelf-name">最近阅读</span>
  </el-row>
  <el-row :gutter="20">
    <el-scrollbar>
      <div class="scrollbar-flex-content">
        <div v-for="(book, index) in latestReadBookInfo" :key="index">
          <div class="scrollbar-item" @click="goRead(book.id)">
            <img :src="book.coverImg" alt="" title="封面" class="scrollbar-item-img" />
            <el-text class="title" :title="book.title"> 《{{ book.title }}》</el-text>
          </div>
        </div>
      </div>
    </el-scrollbar>
  </el-row>
  <el-divider />
  <el-row :gutter="20">
    <span class="shelf-name">书架1</span>
    <el-col :span="6" :offset="6">
      <div class="grid-content ep-bg-purple" />
    </el-col>
    <el-col :span="6" :offset="6">
      <div class="grid-content ep-bg-purple" />
    </el-col>
  </el-row>
  <el-divider />
  <el-row :gutter="20">
    <span class="shelf-name">书架2</span>
    <el-col :span="12" :offset="6">
      <div class="grid-content ep-bg-purple" />
    </el-col>
  </el-row>
  <el-divider />
  <div class="doc-add-btn">
    <DocumentAdd @click="openUploadBookDialog" />
    <span>导入</span>
  </div>
  <AddBook ref="addBookRef" :submit-form="submitForm" />
</template>

<style scoped>
.home-common-box {
  margin: 100px;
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
}

.title {
  font-size: 13px;
  margin-top: 5px;
  width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-wrap: wrap;
}

.scrollbar-item {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  width: 100px;
  text-align: center;
  margin: 10px 15px 20px; /* 调整间距 */
  border-radius: 8px; /* 增大圆角 */
  transition: all 0.3s ease; /* 添加过渡效果 */
  padding: 8px;
}

/* 如果需要处理书名的文本溢出，可以添加专门的样式 */
.scrollbar-item span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  width: 100%;
}

.scrollbar-item:hover {
  box-shadow: var(--el-box-shadow-light);
  background: var(--el-color-primary-light-8);
  transform: translateY(-2px);
}

.scrollbar-item-img {
  margin-top: 5px;
  width: 90%;
  height: 120px; /* 固定高度 */
  object-fit: cover; /* 保持图片比例 */
  border-radius: 4px;
  box-shadow: 1px 2px 4px rgba(0, 0, 0, 0.1); /* 添加阴影 */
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
</style>

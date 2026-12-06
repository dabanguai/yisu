<script setup lang="ts">
import type { InspirationConversation } from '../../interface/Library';
import { onMounted, ref } from 'vue';
import InspirationChat from '../components/InspirationChat.vue';

const items = ref<Omit<InspirationConversation, 'messages' | 'result'>[]>([]);
const page = ref(1);
const total = ref(0);
const loading = ref(false);
const error = ref('');
const chatVisible = ref(false);
const chatId = ref<number>();
const labels = { chat: '自由交流', writing: '写作构思', reading: '阅读探索', books: '推荐书单' };
async function load(nextPage = 1) {
  loading.value = true;
  error.value = '';
  try {
    const result = await window.electron.library.listInspirationConversations(nextPage);
    items.value = result.items;
    total.value = result.total;
    page.value = nextPage;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '无法读取生成记录';
  } finally {
    loading.value = false;
  }
}
function open(id?: number) {
  chatId.value = id;
  chatVisible.value = true;
}
onMounted(() => load());
</script>

<template>
  <section class="library-page">
    <div class="page-heading">
      <h1>灵感生成记录</h1>
      <el-button type="primary" @click="open()">进入交流池</el-button>
    </div>
    <p class="muted">查看推荐结果与交流记录，打开任意记录即可继续对话。</p>
    <p v-if="error" role="alert" class="error-text">
      {{ error }} <el-button text @click="load(page)">重试</el-button>
    </p>
    <el-table
      v-loading="loading"
      :data="items"
      empty-text="暂无生成记录，从灵感小簿生成推荐或进入交流池开始"
    >
      <el-table-column prop="title" label="主题" min-width="220" show-overflow-tooltip />
      <el-table-column label="类型" width="110">
        <template #default="{ row }">
          {{ labels[row.kind as keyof typeof labels] }}
        </template>
      </el-table-column>
      <el-table-column label="最近交流" min-width="170">
        <template #default="{ row }">
          {{ new Date(row.updatedAt).toLocaleString() }}
        </template>
      </el-table-column>
      <el-table-column
        label="操作"
        width="150"
        align="left"
        header-align="left"
        class-name="history-actions"
      >
        <template #default="{ row }">
          <el-button text type="primary" @click="open(row.id)"> 查看 / 继续交流 </el-button>
        </template>
      </el-table-column>
    </el-table>
    <nav v-if="total > 20" class="toolbar pagination" aria-label="生成记录分页">
      <el-button :disabled="page === 1 || loading" @click="load(page - 1)">上一页</el-button>
      <span>第 {{ page }} 页 · 共 {{ total }} 条</span>
      <el-button :disabled="page * 20 >= total || loading" @click="load(page + 1)">
        下一页
      </el-button>
    </nav>
    <InspirationChat v-model="chatVisible" :conversation-id="chatId" @saved="load(page)" />
  </section>
</template>

<style scoped>
@import '../styles/library.css';
:deep(.history-actions .el-button) {
  padding-left: 0;
  padding-right: 0;
}
</style>

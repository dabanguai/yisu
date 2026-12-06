<script setup lang="ts">
import type { KindleTransferPage } from '../../interface/Kindle';
import { onMounted, ref } from 'vue';

const result = ref<KindleTransferPage>({ items: [], total: 0 });
const page = ref(1);
const loading = ref(false);
const error = ref('');
const labels = { submitted: '邮件已提交', failed: '发送失败', unconfirmed: '发送未确认' };

async function load() {
  loading.value = true;
  error.value = '';
  try {
    result.value = await window.electron.kindle.history(page.value);
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '无法读取传输记录';
  } finally {
    loading.value = false;
  }
}

function time(value: string) {
  return new Date(value).toLocaleString('zh-CN', { hour12: false });
}

onMounted(load);
</script>

<template>
  <article class="library-page">
    <header class="page-heading">
      <h1>Kindle 传输记录</h1>
      <el-button :loading="loading" @click="load">刷新</el-button>
    </header>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
    <p v-if="loading" role="status">正在读取传输记录…</p>
    <el-empty v-else-if="!result.items.length && !error" description="暂无传输记录" />
    <article v-for="record in result.items" :key="record.id" class="entry-card transfer-record">
      <header>
        <strong>{{ labels[record.status] }}</strong>
        <time>{{ time(record.createdAt) }}</time>
      </header>
      <p>发件邮箱：{{ record.sender }}</p>
      <p>收件邮箱：{{ record.recipient }}</p>
      <table>
        <thead>
          <tr>
            <th scope="col">附件</th>
            <th scope="col">大小</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(file, index) in record.files" :key="index">
            <td>{{ file.name }}</td>
            <td>{{ (file.size / 1_000_000).toFixed(2) }} MB</td>
          </tr>
        </tbody>
      </table>
      <p v-if="record.error" class="error-text">{{ record.error }}</p>
    </article>
    <el-pagination
      v-if="result.total > 20"
      v-model:current-page="page"
      :disabled="loading"
      :total="result.total"
      :page-size="20"
      layout="prev, pager, next"
      class="pagination"
      @current-change="load"
    />
  </article>
</template>

<style scoped>
@import '../styles/library.css';
.transfer-record header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
.transfer-record time {
  color: var(--app-muted);
}
.transfer-record p {
  overflow-wrap: anywhere;
}
table {
  width: 100%;
  border-collapse: collapse;
}
th,
td {
  text-align: left;
  padding: 10px 0;
  border-bottom: 1px solid var(--app-border);
  overflow-wrap: anywhere;
}
th:last-child,
td:last-child {
  text-align: right;
  white-space: nowrap;
}
</style>

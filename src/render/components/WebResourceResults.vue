<script setup lang="ts">
import type { WebResourceAction, WebResourceSearchState } from '../../interface/Library';

defineProps<{ state: WebResourceSearchState }>();
defineEmits<{
  control: [action: WebResourceAction];
  open: [url: string];
  copy: [value: string];
}>();
</script>

<template>
  <div class="web-resource-results">
    <div class="search-progress" :class="{ 'error-text': state.status === 'failed' }">
      <p role="status" aria-live="polite">{{ state.message }}</p>
      <div class="toolbar actions">
        <el-button v-if="state.status !== 'cancelled'" @click="$emit('control', 'show')">
          查看检索窗口
        </el-button>
        <el-button
          v-if="state.status === 'waiting'"
          type="primary"
          @click="$emit('control', 'continue')"
        >
          继续检索
        </el-button>
        <el-button
          v-if="['running', 'waiting'].includes(state.status)"
          @click="$emit('control', 'cancel')"
        >
          停止检索
        </el-button>
      </div>
    </div>
    <component
      :is="state.books.length > 1 ? 'details' : 'section'"
      v-for="(book, index) in state.books"
      :key="`${state.id}:${index}`"
      :class="{ 'book-result-group': state.books.length > 1 }"
    >
      <summary v-if="state.books.length > 1">
        <strong>{{ book.keyword }}</strong>
        <span class="muted" :class="{ 'error-text': book.status === 'failed' }">{{
          book.message
        }}</span>
      </summary>
      <p role="status" :class="{ 'error-text': book.status === 'failed' }">{{ book.message }}</p>
      <p class="muted">搜索词：{{ book.searchQuery }}</p>
      <el-button @click="$emit('open', book.searchUrl)">打开搜索页</el-button>
      <article v-for="item in book.items" :key="item.id" class="entry-card web-resource-card">
        <h2>{{ item.title }}</h2>
        <p class="muted">
          来源：{{ item.sourceName
          }}<span v-if="item.formats.length"> · {{ item.formats.join(' / ') }}</span>
        </p>
        <p class="muted">{{ item.message }}</p>
        <div v-if="item.shares.length" class="share-table">
          <table>
            <thead>
              <tr>
                <th scope="col">网盘与提取码</th>
                <th scope="col">检查状态</th>
                <th scope="col">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="share in item.shares" :key="share.url">
                <td>
                  <strong>{{ share.provider }}</strong>
                  <p v-if="share.code">
                    提取码：<code>{{ share.code }}</code>
                  </p>
                  <p v-else class="muted">未发现公开提取码</p>
                </td>
                <td :class="{ 'error-text': share.status === 'unavailable' }">
                  {{ share.message }}
                </td>
                <td>
                  <div class="share-actions">
                    <el-button type="primary" @click="$emit('open', share.url)">打开网盘</el-button>
                    <el-button
                      @click="
                        $emit('copy', `${share.url}${share.code ? `\n提取码：${share.code}` : ''}`)
                      "
                    >
                      复制链接与提取码
                    </el-button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="toolbar actions">
          <el-button @click="$emit('open', item.sourceUrl)">查看来源页</el-button>
          <el-button @click="$emit('copy', item.sourceUrl)">复制来源链接</el-button>
        </div>
      </article>
    </component>
  </div>
</template>

<style scoped>
@import '../styles/library.css';

.search-progress {
  margin-top: 20px;
}

.web-resource-card h2 {
  overflow-wrap: anywhere;
}

.share-table {
  overflow-x: auto;
}

table {
  width: 100%;
  min-width: 480px;
  border-collapse: collapse;
  font-size: 14px;
}

th,
td {
  padding: 12px;
  text-align: left;
  vertical-align: top;
  border-bottom: 1px solid var(--app-border);
}

th {
  color: var(--app-muted);
  font-weight: 500;
}

td p {
  margin: 8px 0 0;
}

code {
  color: var(--app-accent);
  font-size: 15px;
  user-select: all;
}

.share-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}

.share-actions .el-button {
  margin-left: 0;
}
</style>

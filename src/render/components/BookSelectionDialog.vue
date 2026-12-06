<script setup lang="ts">
import { computed, ref } from 'vue';

const props = defineProps<{
  items: { id: string; title: string; author: string }[];
  modelValue: string[];
  disabled?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>();
const visible = ref(false);
const keyword = ref('');
const draft = ref<string[]>([]);
const filtered = computed(() =>
  props.items.filter((book) =>
    `${book.title} ${book.author}`.toLowerCase().includes(keyword.value.trim().toLowerCase()),
  ),
);
const selectedCount = computed(
  () => props.items.filter((book) => draft.value.includes(book.id)).length,
);

function open() {
  draft.value = [...props.modelValue];
  keyword.value = '';
  visible.value = true;
}

function confirm() {
  emit('update:modelValue', [...draft.value]);
  visible.value = false;
}
</script>

<template>
  <el-button class="quick-select-button" :disabled="disabled || !items.length" @click="open">
    多选
  </el-button>
  <el-dialog
    v-model="visible"
    title="多选书籍"
    width="640px"
    append-to-body
    class="book-selection-dialog"
  >
    <el-input v-model="keyword" clearable placeholder="搜索书名或作者" aria-label="筛选多选列表" />
    <div class="selection-actions">
      <el-button
        :disabled="!filtered.length"
        @click="draft = [...new Set([...draft, ...filtered.map((book) => book.id)])]"
      >
        全选当前结果
      </el-button>
      <el-button :disabled="!draft.length" @click="draft = []">清空选择</el-button>
      <span>已选 {{ selectedCount }} 本</span>
    </div>
    <div class="selection-list">
      <table>
        <thead>
          <tr>
            <th scope="col">选择</th>
            <th scope="col">书名</th>
            <th scope="col">作者</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="book in filtered" :key="book.id">
            <td>
              <input
                v-model="draft"
                type="checkbox"
                :value="book.id"
                :aria-label="`选择《${book.title}》`"
              />
            </td>
            <td>{{ book.title }}</td>
            <td>{{ book.author || '未知作者' }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!filtered.length" class="empty-list">没有匹配的书籍</p>
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" @click="confirm">确认选择（{{ selectedCount }}）</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.selection-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin: 16px 0;
}
.selection-actions .el-button + .el-button {
  margin-left: 0;
}
.selection-actions span {
  color: var(--app-muted);
}
.selection-list {
  max-height: 50vh;
  overflow: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  color: var(--app-text);
  table-layout: fixed;
}
th,
td {
  padding: 12px;
  text-align: left;
  border-bottom: 1px solid var(--app-border);
  overflow-wrap: anywhere;
}
th {
  position: sticky;
  top: 0;
  background: var(--app-surface);
}
th:first-child {
  width: 48px;
}
th:last-child {
  width: 30%;
}
input[type='checkbox'] {
  width: 18px;
  height: 18px;
  accent-color: var(--el-color-primary);
  cursor: pointer;
}
.empty-list {
  color: var(--app-muted);
  text-align: center;
  padding: 24px;
}
</style>

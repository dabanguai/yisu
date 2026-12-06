<script setup lang="ts">
import type { InspirationConversation, InspirationEntry } from '../../interface/Library';
import { ElMessage } from 'element-plus';
import { nextTick, ref, watch } from 'vue';
import InspirationPreview from './InspirationPreview.vue';

const props = defineProps<{
  modelValue: boolean;
  conversationId?: number;
  initialEntryIds?: number[];
}>();
const emit = defineEmits(['update:modelValue', 'saved']);
const conversation = ref<InspirationConversation>();
const content = ref('');
const selectedIds = ref<number[]>([]);
const selectedEntries = ref<InspirationEntry[]>([]);
const loading = ref(false);
const sending = ref(false);
const ready = ref(false);
const error = ref('');
const configured = ref(false);
const messagesElement = ref<HTMLElement>();
const pickerVisible = ref(false);
const saveVisible = ref(false);
const saveTitle = ref('');
const saveIndex = ref(0);
const saving = ref(false);
const saveError = ref('');
const materials = ref<InspirationEntry[]>([]);
const keyword = ref('');
const page = ref(1);
const total = ref(0);
const materialError = ref('');
const materialLoading = ref(false);

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    loading.value = true;
    ready.value = false;
    error.value = '';
    content.value = '';
    conversation.value = undefined;
    selectedIds.value = props.conversationId ? [] : [...(props.initialEntryIds || [])];
    selectedEntries.value = [];
    pickerVisible.value = false;
    try {
      configured.value = (await window.electron.library.aiStatus()).configured;
      if (props.conversationId) {
        conversation.value = await window.electron.library.getInspirationConversation(
          props.conversationId,
        );
      } else {
        selectedEntries.value = await Promise.all(
          selectedIds.value.map((id) => window.electron.library.getInspiration(id)),
        );
      }
      ready.value = true;
      await scrollToEnd();
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : '无法读取交流';
    } finally {
      loading.value = false;
    }
  },
);

async function scrollToEnd() {
  await nextTick();
  messagesElement.value?.scrollTo({ top: messagesElement.value.scrollHeight });
}

async function loadMaterials(nextPage = 1) {
  page.value = nextPage;
  materialLoading.value = true;
  materialError.value = '';
  try {
    const result = await window.electron.library.listInspirations({
      page: nextPage,
      keyword: keyword.value,
    });
    materials.value = result.items;
    total.value = result.total;
  } catch (cause) {
    materialError.value = cause instanceof Error ? cause.message : '无法读取素材';
  } finally {
    materialLoading.value = false;
  }
}

function select(entry: InspirationEntry, checked: boolean) {
  if (checked) {
    if (selectedIds.value.length >= 30) {
      ElMessage.info('每轮最多选择 30 条素材');
      return;
    }
    selectedIds.value.push(entry.id);
    selectedEntries.value.push(entry);
  } else {
    selectedIds.value = selectedIds.value.filter((id) => id !== entry.id);
    selectedEntries.value = selectedEntries.value.filter((item) => item.id !== entry.id);
  }
}

async function send() {
  if (sending.value || !ready.value || !content.value.trim()) return;
  sending.value = true;
  error.value = '';
  try {
    conversation.value = await window.electron.library.chatInspiration({
      conversationId: conversation.value?.id,
      content: content.value,
      entryIds: [...selectedIds.value],
    });
    content.value = '';
    selectedIds.value = [];
    selectedEntries.value = [];
    emit('saved');
    await scrollToEnd();
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '发送失败，请重试';
  } finally {
    sending.value = false;
  }
}

function editReplyTitle(index: number) {
  saveIndex.value = index;
  const question = conversation.value?.messages
    .slice(0, index)
    .reverse()
    .find((message) => message.role === 'user');
  saveTitle.value = (question?.content || '').slice(0, 255);
  saveError.value = '';
  saveVisible.value = true;
}

async function saveIdea() {
  if (!conversation.value || saving.value) return;
  saving.value = true;
  saveError.value = '';
  try {
    conversation.value = await window.electron.library.saveInspirationReply({
      conversationId: conversation.value.id,
      messageIndex: saveIndex.value,
      title: saveTitle.value,
    });
    saveVisible.value = false;
    emit('saved');
    ElMessage.success('已保存为独立灵感');
  } catch (cause) {
    saveError.value = cause instanceof Error ? cause.message : '保存失败';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="conversation?.title || '交流池'"
    width="900px"
    class="inspiration-chat-dialog"
    :close-on-click-modal="false"
    :close-on-press-escape="!sending && !loading && !saving"
    :show-close="!sending && !loading && !saving"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <p v-if="loading" role="status">正在读取交流…</p>
    <div
      v-else
      ref="messagesElement"
      class="chat-messages"
      aria-label="交流内容"
      aria-live="polite"
      :aria-busy="sending"
    >
      <el-empty v-if="!conversation" description="聊聊你的想法，或加入素材后一起探索" />
      <article
        v-for="(message, index) in conversation?.messages || []"
        :key="index"
        class="chat-message"
        :class="message.role"
      >
        <div class="message-heading">
          <div class="message-label">
            <strong>{{ message.role === 'user' ? '你' : '小粟' }}</strong>
            <el-tag v-if="message.savedEntryId" size="small" type="success">
              已保存为独立灵感
            </el-tag>
          </div>
          <el-button
            v-if="message.role === 'assistant' && !message.savedEntryId"
            text
            size="small"
            :disabled="sending || saving || message.content.length > 10000"
            @click="editReplyTitle(index)"
          >
            保存为独立灵感
          </el-button>
        </div>
        <p>{{ message.content }}</p>
        <details v-if="message.sources?.length" class="chat-sources">
          <summary>本轮素材 · {{ message.sources.length }} 条</summary>
          <div v-for="source in message.sources" :key="source.id">
            <strong>{{ source.title || source.bookTitle || `灵感 #${source.id}` }}</strong>
            <p>{{ source.content }}</p>
            <p v-if="source.note">备注：{{ source.note }}</p>
          </div>
        </details>
      </article>
      <p v-if="sending" role="status">小粟正在思考…</p>
    </div>
    <div class="chat-composer">
      <p v-if="!configured && !loading" class="muted">
        AI 尚未配置，请设置 DASHSCOPE_API_KEY 后重启应用。
      </p>
      <div class="chat-tools">
        <el-tooltip content="历史对话会持续保留，可随时补充素材" placement="top">
          <el-button
            :disabled="sending || loading || saving"
            @click="
              pickerVisible = true;
              loadMaterials();
            "
          >
            素材加码
          </el-button>
        </el-tooltip>
        <el-button
          v-if="selectedIds.length"
          text
          :disabled="sending"
          @click="
            selectedIds = [];
            selectedEntries = [];
          "
        >
          清空素材
        </el-button>
      </div>
      <div class="selected-materials">
        <el-tag
          v-for="entry in selectedEntries"
          :key="entry.id"
          :closable="!sending"
          @close="select(entry, false)"
        >
          {{ entry.title || entry.content.slice(0, 24) }}
        </el-tag>
      </div>
      <el-input
        v-model="content"
        type="textarea"
        :rows="3"
        maxlength="10000"
        show-word-limit
        :disabled="sending || loading"
        placeholder="输入想法或问题，可不选素材直接交流"
        aria-label="交流内容输入"
      />
      <p v-if="error" role="alert" class="error-text">{{ error }}</p>
      <div class="chat-send">
        <el-button
          type="primary"
          :loading="sending"
          :disabled="!ready || !configured || !content.trim()"
          @click="send"
        >
          发送
        </el-button>
      </div>
    </div>
    <el-dialog
      v-model="saveVisible"
      title="保存为独立灵感"
      width="520px"
      append-to-body
      :close-on-click-modal="!saving"
      :close-on-press-escape="!saving"
      :show-close="!saving"
    >
      <form @submit.prevent="saveIdea">
        <label for="reply-idea-title">标题</label>
        <el-input
          id="reply-idea-title"
          v-model="saveTitle"
          maxlength="255"
          :disabled="saving"
          aria-label="独立灵感标题"
        />
        <p v-if="saveError" role="alert" class="error-text">{{ saveError }}</p>
      </form>
      <template #footer>
        <el-button :disabled="saving" @click="saveVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" :disabled="!saveTitle.trim()" @click="saveIdea">
          保存
        </el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="pickerVisible" title="加入本轮素材" width="650px" append-to-body>
      <form class="chat-tools" @submit.prevent="loadMaterials()">
        <el-input
          v-model="keyword"
          maxlength="100"
          placeholder="搜索摘录、灵感或备注"
          aria-label="搜索交流素材"
          clearable
        /><el-button native-type="submit" :loading="materialLoading">查询</el-button>
      </form>
      <p v-if="materialError" role="alert" class="error-text">{{ materialError }}</p>
      <div v-loading="materialLoading" class="material-list">
        <el-empty
          v-if="!materialLoading && !materials.length"
          description="暂无素材，可直接自由交流"
        />
        <div v-for="entry in materials" :key="entry.id" class="material-item">
          <el-checkbox
            :model-value="selectedIds.includes(entry.id)"
            @change="select(entry, Boolean($event))"
          >
            {{ entry.title || entry.bookTitle || '阅读摘录' }}
          </el-checkbox>
          <InspirationPreview :content="entry.content" :title="entry.title || '灵感详情'" />
        </div>
      </div>
      <template #footer>
        <div class="material-footer">
          <nav class="material-pagination" aria-label="交流素材分页">
            <el-button :disabled="page === 1 || materialLoading" @click="loadMaterials(page - 1)">
              上一页
            </el-button>
            <span>第 {{ page }} 页 · 共 {{ total }} 条</span>
            <el-button
              :disabled="page * 20 >= total || materialLoading"
              @click="loadMaterials(page + 1)"
            >
              下一页
            </el-button>
          </nav>
          <el-button type="primary" @click="pickerVisible = false">
            确定（{{ selectedIds.length }} 条）
          </el-button>
        </div>
      </template>
    </el-dialog>
  </el-dialog>
</template>

<style scoped>
.chat-messages {
  max-height: 48vh;
  min-height: 180px;
  overflow-y: auto;
  padding: 0 12px;
}
.chat-message {
  padding: 16px 0;
  border-bottom: 1px solid var(--app-border);
  overflow-wrap: anywhere;
}
.chat-message.user {
  color: var(--app-muted);
}
.message-label,
.message-heading,
.chat-tools {
  display: flex;
  align-items: center;
  gap: 10px;
}
.message-heading {
  justify-content: space-between;
}
.chat-message p,
.chat-sources p {
  white-space: pre-wrap;
  line-height: 1.8;
}
.chat-sources {
  padding: 10px;
  background: var(--app-soft);
  border-radius: 6px;
}
.chat-sources summary {
  cursor: pointer;
}
.chat-composer {
  padding-top: 16px;
}
.chat-tools {
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.chat-tools .el-input {
  flex: 1;
  min-width: 140px;
}
.material-footer,
.material-pagination {
  display: flex;
  align-items: center;
  gap: 10px;
}
.material-footer {
  justify-content: space-between;
}
.material-pagination .el-button + .el-button {
  margin-left: 0;
}
.muted {
  color: var(--app-muted);
  font-size: 13px;
}
.selected-materials {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.selected-materials .el-tag {
  max-width: 100%;
  height: auto;
  white-space: normal;
  overflow-wrap: anywhere;
}
.chat-send {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.error-text {
  color: var(--el-color-danger);
}
.material-list {
  max-height: 45vh;
  overflow-y: auto;
}
.material-item {
  padding: 12px 0;
  border-bottom: 1px solid var(--app-border);
  overflow-wrap: anywhere;
}
.material-item p {
  margin: 4px 0;
  white-space: pre-wrap;
  color: var(--app-muted);
}
.material-item :deep(.el-checkbox) {
  max-width: 100%;
  height: auto;
}
.material-item :deep(.el-checkbox__label) {
  white-space: normal;
}
</style>

<style>
.inspiration-chat-dialog {
  max-width: calc(100vw - 32px);
  margin-top: 4vh;
}
.inspiration-chat-dialog .el-dialog__title {
  overflow-wrap: anywhere;
}
</style>

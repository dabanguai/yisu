<script setup lang="ts">
import type { KindleStatus } from '../../interface/Kindle';
import { UploadFilled } from '@element-plus/icons-vue';
import { computed, onMounted, ref } from 'vue';
import { isKindleEmail, KINDLE_EXTENSIONS, kindleFilesError } from '../../interface/Kindle';

const status = ref<KindleStatus>();
const loading = ref(true);
const sending = ref(false);
const email = ref('');
const files = ref<File[]>([]);
const error = ref('');
const success = ref('');
const totalBytes = computed(() => files.value.reduce((sum, file) => sum + file.size, 0));
const accept = KINDLE_EXTENSIONS.map((extension) => `.${extension}`).join(',');

onMounted(async () => {
  try {
    status.value = await window.electron.kindle.status();
  } catch (reason) {
    error.value = reason.message || '无法读取发件邮箱配置，请重新进入页面';
  } finally {
    loading.value = false;
  }
});

function formatSize(bytes: number) {
  return bytes < 1_000_000
    ? `${Math.ceil(bytes / 1_000)} KB`
    : `${(bytes / 1_000_000).toFixed(2)} MB`;
}

function chooseFiles(event: Event) {
  const input = event.target as HTMLInputElement;
  const selected = [...files.value, ...Array.from(input.files || [])];
  input.value = '';
  success.value = '';
  error.value = kindleFilesError(selected, status.value.maxTotalBytes);
  if (!error.value) files.value = selected;
}

function removeFile(index: number) {
  files.value.splice(index, 1);
  error.value = '';
  success.value = '';
}

async function send() {
  error.value = '';
  success.value = '';
  if (!isKindleEmail(email.value)) {
    error.value = '请填写有效的 Kindle 专属邮箱（@kindle.com 或 @free.kindle.com）';
    return;
  }
  error.value = kindleFilesError(files.value, status.value.maxTotalBytes);
  if (error.value) return;
  sending.value = true;
  try {
    const attachments = await Promise.all(
      files.value.map(async (file) => ({
        name: file.name,
        data: new Uint8Array(await file.arrayBuffer()),
      })),
    );
    await window.electron.kindle.send({ email: email.value, files: attachments });
    success.value = `${attachments.length} 个文件的邮件已提交至 ${email.value}，请联网同步 Kindle，并留意亚马逊的验证或退信邮件。`;
    files.value = [];
  } catch (reason) {
    error.value = reason.message || '发送未确认，请检查发件邮箱记录';
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <article class="library-page kindle-import">
    <header class="page-heading">
      <h1>导入Kindle</h1>
      <RouterLink class="guide-link" to="/resources/kindle-email?from=kindle">
        邮箱传输说明 →
      </RouterLink>
    </header>
    <p class="muted page-intro">选择本地文件，通过邮件发送到 Kindle 书库。</p>

    <p v-if="loading" class="muted" role="status">正在读取发件邮箱配置…</p>
    <p v-else-if="status && !status.configured" class="configuration-notice" role="alert">
      {{ status.configurationError }}
    </p>
    <p v-if="status?.configured" class="sender-note">发件邮箱：{{ status.sender }}。</p>

    <form class="entry-card" :aria-busy="sending" @submit.prevent="send">
      <label for="kindle-email" class="field-label">Kindle 邮箱</label>
      <input
        id="kindle-email"
        v-model.trim="email"
        class="email-input"
        type="email"
        required
        maxlength="254"
        placeholder="例如：yourname@kindle.com"
        autocomplete="email"
        :disabled="sending"
        aria-describedby="kindle-email-help"
      />
      <p id="kindle-email-help" class="muted field-help">
        在 Kindle 的“设置 → 您的账户”中查看设备专属邮箱。
      </p>

      <div class="upload-heading">
        <span class="field-label">上传文件</span>
        <span v-if="status" class="muted">{{ files.length }} / {{ status.maxFiles }} 个</span>
      </div>
      <div class="file-picker" :class="{ 'is-disabled': loading || sending || !status }">
        <input
          id="kindle-files"
          type="file"
          :accept="accept"
          multiple
          :disabled="loading || sending || !status"
          aria-label="选择 Kindle 附件"
          aria-describedby="kindle-file-limits"
          @change="chooseFiles"
        />
        <UploadFilled aria-hidden="true" />
        <label for="kindle-files">点击选择文件，可多选</label>
        <span>EPUB、PDF、TXT、RTF、HTML 及常见图片格式</span>
      </div>
      <p v-if="status" id="kindle-file-limits" class="muted field-help">
        每次最多 {{ status.maxFiles }} 个文件，合计不超过
        {{ status.maxTotalBytes / 1_000_000 }} MB。 该上限已为邮件编码预留空间；不支持 MOBI、AZW3
        或网盘链接。
      </p>

      <ul v-if="files.length" class="file-list" aria-label="已选择的附件">
        <li v-for="(file, index) in files" :key="index">
          <span class="file-name" :title="file.name">{{ file.name }}</span>
          <span class="file-size">{{ formatSize(file.size) }}</span>
          <button
            type="button"
            :disabled="sending"
            :aria-label="`移除 ${file.name}`"
            @click="removeFile(index)"
          >
            移除
          </button>
        </li>
      </ul>
      <p v-if="error" class="error-text" role="alert">{{ error }}</p>
      <p v-if="success" class="success-text" role="status">{{ success }}</p>
      <div class="send-actions">
        <span class="muted">已选 {{ files.length }} 个文件 · {{ formatSize(totalBytes) }}</span>
        <el-button
          native-type="submit"
          type="primary"
          :loading="sending"
          :disabled="loading || !status?.configured || !files.length || !email"
        >
          {{ sending ? '正在发送…' : '发送到 Kindle' }}
        </el-button>
      </div>
    </form>
    <p class="muted delivery-note">
      邮件提交后，亚马逊仍需处理文档。请让 Kindle 保持联网，并按需确认亚马逊发送的验证邮件。
    </p>
  </article>
</template>

<style scoped>
@import '../styles/library.css';

.kindle-import {
  max-width: 820px;
}
.page-heading {
  flex-wrap: wrap;
}
.page-intro {
  margin: 12px 0 24px;
}
.guide-link {
  color: var(--app-accent);
  font-size: 14px;
  text-underline-offset: 4px;
}
.sender-note,
.configuration-notice {
  padding: 14px 18px;
  border-radius: 8px;
  background: var(--app-tint);
  font-size: 13px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.configuration-notice {
  color: var(--app-muted);
}
.entry-card {
  padding: 28px;
  border-radius: 12px;
}
.field-label {
  display: block;
  font-size: 14px;
  font-weight: 600;
}
.email-input {
  width: 100%;
  box-sizing: border-box;
  margin-top: 10px;
  padding: 11px 12px;
  border: 1px solid var(--app-control-border);
  border-radius: 6px;
  color: var(--app-text);
  background: var(--app-input);
  font: inherit;
  font-size: 14px;
}
.email-input::placeholder {
  color: var(--app-muted);
}
.email-input:focus-visible,
.file-picker:focus-within {
  outline: 2px solid var(--app-accent);
  outline-offset: 3px;
}
.field-help {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.8;
}
.upload-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 30px 0 12px;
}
.file-picker {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 28px 16px;
  border: 1px dashed var(--app-control-border);
  border-radius: 8px;
  background: var(--app-soft);
  text-align: center;
}
.file-picker:hover {
  border-color: var(--app-accent);
}
.file-picker svg {
  width: 36px;
  height: 36px;
  color: var(--app-accent);
}
.file-picker label {
  font-size: 14px;
}
.file-picker span {
  color: var(--app-muted);
  font-size: 12px;
}
.file-picker input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}
.file-picker.is-disabled {
  opacity: 0.6;
}
.file-picker.is-disabled input {
  cursor: default;
}
.file-list {
  list-style: none;
  margin: 18px 0 0;
  padding: 0;
}
.file-list li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--app-border);
  font-size: 13px;
}
.file-name {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.file-size {
  flex-shrink: 0;
  color: var(--app-muted);
  font-size: 12px;
}
.file-list button {
  border: 0;
  padding: 4px;
  background: none;
  color: var(--app-accent);
  cursor: pointer;
  white-space: nowrap;
}
.file-list button:disabled {
  opacity: 0.5;
  cursor: default;
}
.send-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-top: 24px;
}
.send-actions > span {
  font-size: 12px;
}
.success-text {
  color: var(--app-success);
  font-size: 14px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.delivery-note {
  font-size: 12px;
  line-height: 1.8;
}
@media (max-width: 760px) {
  .entry-card {
    padding: 20px;
  }
}
</style>

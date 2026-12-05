<script setup lang="ts">
import type { BookStorageSettings } from '../../interface/Library';
import { computed, onMounted, ref } from 'vue';
import {
  appearance,
  appearanceError,
  backgrounds,
  defaultAppearance,
  activeBackground as selectedBackground,
} from '../config/appearance';

const bookStorage = ref<BookStorageSettings>();
const isDefaultBookStorage = computed(
  () =>
    Boolean(bookStorage.value) &&
    bookStorage.value!.directory === bookStorage.value!.defaultDirectory,
);
const storageBusy = ref(false);
const storageError = ref('');

async function loadBookStorage() {
  storageBusy.value = true;
  storageError.value = '';
  try {
    bookStorage.value = await window.electron.library.getBookStorage();
  } catch (cause) {
    storageError.value = cause instanceof Error ? cause.message : '无法读取书籍保存路径';
  } finally {
    storageBusy.value = false;
  }
}

async function changeBookStorage(reset = false) {
  storageBusy.value = true;
  storageError.value = '';
  try {
    const result = reset
      ? await window.electron.library.resetBookStorage()
      : await window.electron.library.chooseBookStorage();
    if (result) bookStorage.value = result;
  } catch (cause) {
    storageError.value = cause instanceof Error ? cause.message : '无法保存书籍路径';
  } finally {
    storageBusy.value = false;
  }
}

onMounted(loadBookStorage);

function resetAppearance() {
  Object.assign(appearance, defaultAppearance);
}
</script>

<template>
  <div class="settings-page">
    <header class="settings-heading">
      <h1>设置</h1>
      <p>设置书籍保存位置，调整阅读外观。</p>
    </header>

    <section class="appearance-section book-storage-section" aria-labelledby="book-storage-heading">
      <div class="appearance-section-heading">
        <h2 id="book-storage-heading">书籍本地保存路径</h2>
        <span v-if="isDefaultBookStorage">默认目录</span>
      </div>
      <div class="book-storage-controls" :aria-busy="storageBusy">
        <input
          aria-label="书籍本地保存路径"
          :value="bookStorage?.directory || ''"
          :title="bookStorage?.directory"
          readonly
          :placeholder="storageBusy ? '正在读取保存路径…' : '请选择保存目录'"
        />
        <el-button :disabled="storageBusy" @click="changeBookStorage()">选择文件夹</el-button>
        <el-button :disabled="storageBusy" @click="changeBookStorage(true)">恢复默认目录</el-button>
      </div>
      <p class="book-storage-note">
        用于“找书”下载的书籍。更改后仅影响新下载；已有书籍与本地导入文件保留原位置。
      </p>
      <p v-if="storageError" class="book-storage-error" role="alert">{{ storageError }}</p>
    </section>

    <section class="appearance-section" aria-labelledby="background-heading">
      <div class="appearance-section-heading">
        <h2 id="background-heading">外观方案</h2>
        <span>当前：{{ selectedBackground.name }} · {{ selectedBackground.modeLabel }}</span>
      </div>
      <div class="background-options" role="group" aria-label="外观方案">
        <button
          v-for="background in backgrounds"
          :key="background.id"
          type="button"
          class="background-option"
          :class="{ 'is-selected': appearance.background === background.id }"
          :aria-label="background.name"
          :aria-pressed="appearance.background === background.id"
          @click="appearance.background = background.id"
        >
          <div class="background-thumbnail">
            <img :src="background.image" alt="" />
            <span v-if="background.id === 'landscape'" class="default-background-badge">默认</span>
            <span class="background-check" aria-hidden="true">✓</span>
          </div>
          <span class="background-info">
            <strong>{{ background.name }}</strong>
            <span class="theme-mode">{{ background.modeLabel }}</span>
            <span>{{ background.description }}</span>
          </span>
        </button>
      </div>
      <p class="book-storage-note">背景与配色成套切换，侧栏、文字、按钮及阅读页同步适配。</p>
    </section>

    <section class="appearance-section" aria-labelledby="reading-appearance-heading">
      <div class="appearance-section-heading">
        <h2 id="reading-appearance-heading">阅读背景</h2>
        <button type="button" class="reset-appearance" @click="resetAppearance">恢复默认</button>
      </div>
      <div class="reading-appearance-content">
        <div class="appearance-controls">
          <div class="appearance-control">
            <div class="appearance-control-label">
              <label for="reader-blur">背景模糊</label>
              <output for="reader-blur">{{ appearance.readerBlur }} px</output>
            </div>
            <input
              id="reader-blur"
              v-model.number="appearance.readerBlur"
              type="range"
              min="0"
              max="32"
              step="1"
            />
            <div class="range-labels"><span>清晰</span><span>柔和</span></div>
          </div>
          <div class="appearance-control">
            <div class="appearance-control-label">
              <label for="reader-opacity">底色不透明度</label>
              <output for="reader-opacity">{{ appearance.readerOpacity }}%</output>
            </div>
            <input
              id="reader-opacity"
              v-model.number="appearance.readerOpacity"
              type="range"
              min="45"
              max="100"
              step="1"
            />
            <div class="range-labels"><span>更通透</span><span>更清晰</span></div>
          </div>
          <p class="appearance-control-note">
            模糊仅作用于背景，文字保持清晰。降低不透明度，可透出更多背景。
          </p>
        </div>
        <div
          class="reading-appearance-preview"
          :style="{ backgroundImage: `url(${selectedBackground.image})` }"
        >
          <div class="reading-preview-sheet">
            <span class="preview-caption">阅读效果预览</span>
            <h3>书页之间</h3>
            <p>窗外的光落在书页上，故事正读到新的章节。</p>
            <p>抬起头，又是一段安静的时光。</p>
            <span class="preview-progress">16.3% · 第一章</span>
          </div>
        </div>
      </div>
    </section>
    <p v-if="appearanceError" class="appearance-save-error" role="alert">{{ appearanceError }}</p>
    <p v-else class="appearance-save-note" role="status">设置即时生效，并保存在本机。</p>
  </div>
</template>

<style scoped>
.settings-page {
  max-width: 1080px;
  margin: 0 auto;
  color: var(--app-text);
}
.settings-heading {
  margin-bottom: 20px;
  padding: 20px 24px;
  border: 1px solid var(--app-border);
  border-radius: 12px;
  background: var(--app-surface);
}
.settings-heading h1 {
  margin: 0 0 8px;
  font-size: 26px;
}
.settings-heading p {
  margin: 0;
  color: var(--app-muted);
  font-size: 14px;
}
.appearance-section {
  padding: 24px;
  margin-bottom: 20px;
  border: 1px solid var(--app-border);
  border-radius: 12px;
  background: var(--app-surface);
}
.appearance-section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}
.appearance-section-heading h2 {
  margin: 0;
  font-size: 17px;
}
.appearance-section-heading > span {
  font-size: 12px;
  color: var(--app-muted);
}
.book-storage-controls {
  display: flex;
  align-items: center;
  gap: 12px;
}
.book-storage-controls input {
  flex: 1;
  min-width: 0;
  box-sizing: border-box;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--app-control-border);
  border-radius: 6px;
  background: var(--app-input);
  color: var(--app-text);
  font: inherit;
  font-size: 13px;
  text-overflow: ellipsis;
}
.book-storage-controls input:focus-visible {
  outline: 2px solid var(--app-accent);
  outline-offset: 2px;
}
.book-storage-controls .el-button + .el-button {
  margin-left: 0;
}
.book-storage-note {
  margin: 14px 0 0;
  color: var(--app-muted);
  font-size: 12px;
  line-height: 1.7;
}
.book-storage-error {
  margin: 12px 0 0;
  color: var(--app-danger);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.background-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.background-option {
  overflow: hidden;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 10px;
  background: var(--app-soft);
  color: inherit;
  text-align: left;
  font: inherit;
  cursor: pointer;
}
.background-option:hover {
  border-color: var(--app-control-border);
}
.background-option.is-selected {
  border-color: var(--app-accent);
  background: var(--app-tint);
}
.background-option:focus-visible,
.reset-appearance:focus-visible {
  outline: 2px solid var(--app-accent);
  outline-offset: 3px;
}
.background-thumbnail {
  position: relative;
  aspect-ratio: 16 / 9;
  overflow: hidden;
}
.background-thumbnail img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.default-background-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  border-radius: 5px;
  padding: 3px 7px;
  color: var(--app-muted);
  background: var(--app-surface);
  font-size: 11px;
}
.background-check {
  position: absolute;
  right: 10px;
  bottom: 10px;
  display: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 2px solid var(--app-solid);
  border-radius: 50%;
  background: var(--app-accent);
  color: var(--app-on-accent);
  font-size: 16px;
}
.is-selected .background-check {
  display: grid;
}
.background-info {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 5px;
  padding: 14px;
}
.background-info strong {
  font-size: 14px;
  font-weight: 600;
}
.background-info > span {
  color: var(--app-muted);
  font-size: 12px;
}
.background-info > span:last-child {
  grid-column: 1 / -1;
}
.background-info .theme-mode {
  padding: 2px 6px;
  border: 1px solid var(--app-border);
  border-radius: 5px;
  color: var(--app-accent);
  font-size: 11px;
}
.reset-appearance {
  border: 0;
  padding: 3px 0;
  color: var(--app-accent);
  background: none;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.reset-appearance:hover {
  text-decoration: underline;
}
.reading-appearance-content {
  display: grid;
  grid-template-columns: minmax(210px, 0.9fr) minmax(0, 1.1fr);
  gap: 36px;
  align-items: center;
}
.appearance-controls {
  min-width: 0;
}
.appearance-control + .appearance-control {
  margin-top: 28px;
}
.appearance-control-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  font-size: 14px;
}
.appearance-control-label output {
  color: var(--app-accent);
  font-variant-numeric: tabular-nums;
  font-size: 13px;
}
.appearance-control input {
  display: block;
  box-sizing: border-box;
  width: 100%;
  margin: 0;
  accent-color: var(--app-accent);
  cursor: pointer;
}
.range-labels {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  color: var(--app-subtle);
  font-size: 11px;
}
.appearance-control-note {
  margin: 22px 0 0;
  color: var(--app-muted);
  font-size: 12px;
  line-height: 1.7;
}
.reading-appearance-preview {
  padding: 20px;
  border-radius: 10px;
  background-position: center;
  background-size: cover;
  overflow: hidden;
}
.reading-preview-sheet {
  color: var(--reader-text);
  padding: 24px;
  border: 1px solid var(--app-border);
  border-radius: 8px;
  background: var(--reader-surface);
  -webkit-backdrop-filter: blur(var(--reader-blur));
  backdrop-filter: blur(var(--reader-blur));
}
.preview-caption {
  font-size: 10px;
  letter-spacing: 1px;
  color: var(--app-muted);
}
.reading-preview-sheet h3 {
  margin: 18px 0 12px;
  font-size: 18px;
  font-weight: 500;
}
.reading-preview-sheet p {
  margin: 0 0 10px;
  font-size: 13px;
  line-height: 1.9;
}
.preview-progress {
  display: block;
  padding-top: 12px;
  margin-top: 20px;
  border-top: 1px solid var(--app-border);
  color: var(--app-muted);
  font-size: 10px;
}
.appearance-save-note,
.appearance-save-error {
  display: inline-block;
  margin: 20px 4px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--app-surface);
  font-size: 12px;
}
.appearance-save-note {
  color: var(--app-muted);
}
.appearance-save-error {
  color: var(--app-danger);
}
@media (max-width: 1050px) {
  .reading-appearance-content {
    grid-template-columns: 1fr;
    gap: 24px;
  }
  .background-options {
    gap: 10px;
  }
  .background-info {
    padding: 10px;
  }
}
@media (max-width: 700px) {
  .book-storage-controls {
    flex-wrap: wrap;
  }
  .book-storage-controls input {
    flex-basis: 100%;
  }
  .background-options {
    grid-template-columns: 1fr;
  }
  .appearance-section {
    padding: 18px;
  }
}
</style>

<script setup lang="ts">
import type { ReaderMarkStyle, ReadingPosition } from '../../interface/Reader';
import type { ReaderContextMenu, ReaderSelection } from '../reader/session';
import { ElMessage } from 'element-plus';
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { onBeforeRouteLeave } from 'vue-router';
import { READER_MARK_COLORS } from '../../interface/Reader';
import { appearance } from '../config/appearance';
import { ReaderSession } from '../reader/session';

const props = defineProps<{
  bookId: number | string;
  sourceEntryId?: number;
  initialChapterId?: number;
}>();
const host = ref<HTMLElement>();
const session = shallowRef<ReaderSession>();
const loading = ref(true);
const error = ref('');
const positionError = ref('');
const title = ref('');
const chapterTitle = ref('');
const currentChapterId = ref<number>();
const fraction = ref(0);
const fontSize = ref(18);
const selection = ref<ReaderSelection | null>(null);
const contextMenu = ref<ReaderContextMenu | null>(null);
const menuElement = ref<HTMLElement>();
const menuPosition = ref({ x: 8, y: 8 });
const palette = ref<ReaderMarkStyle | null>(null);
const savingMark = ref(false);
const selectedMarks = ref<ReturnType<ReaderSession['selectionMarks']>>([]);
const markColors = ref<Record<ReaderMarkStyle, string>>({
  highlight: READER_MARK_COLORS[4],
  squiggly: READER_MARK_COLORS[4],

  underline: READER_MARK_COLORS[4],
});
const markTools: Array<{ style: ReaderMarkStyle; label: string }> = [
  { style: 'highlight', label: '马克笔' },
  { style: 'squiggly', label: '波浪线' },
  { style: 'underline', label: '直线' },
];
const colorNames = ['粉色', '紫色', '蓝色', '绿色', '黄色'];
const collectionVisible = ref(false);
const collectionNote = ref('');
const savingCollection = ref(false);
const footnote = ref('');
const sourceNotice = ref('');
let generation = 0;
let restoring = true;
let visitingSource = false;
let saveTimer: ReturnType<typeof setTimeout>;
let pendingPosition: ReadingPosition | undefined;
let savingPosition: Promise<boolean> | undefined;
const turning = ref(false);

function showContextMenu(point: ReaderContextMenu) {
  if (!selection.value || collectionVisible.value) return;
  palette.value = null;
  selectedMarks.value = session.value?.selectionMarks() || [];
  contextMenu.value = point;
  void nextTick(positionMenu);
}

function positionMenu() {
  if (!contextMenu.value || !menuElement.value) return;
  const { width, height } = menuElement.value.getBoundingClientRect();
  const { x, y, bottom } = contextMenu.value;
  // 首次标记会出现去除入口，预留右侧空间以保持双击目标的位置。
  const removalWidth = selectedMarks.value.length ? 0 : 72;
  menuPosition.value = {
    x: Math.max(8, Math.min(x - width / 2, window.innerWidth - width - removalWidth - 8)),
    y: Math.max(
      8,
      Math.min(y >= height + 16 ? y - height - 10 : bottom + 10, window.innerHeight - height - 8),
    ),
  };
}

async function applyMark(style: ReaderMarkStyle | null, color?: string) {
  if (savingMark.value || !session.value) return false;
  const reader = session.value;
  savingMark.value = true;
  try {
    const marks = reader.prepareMark(style, color || (style ? markColors.value[style] : ''));
    await window.electron.reader.saveMarks({
      bookId: Number(props.bookId),
      bookHash: reader.source.bookHash,
      marks,
    });
    if (reader !== session.value) return false;
    reader.setMarks(marks);
    selectedMarks.value = reader.selectionMarks();
    void nextTick(() => {
      if (menuElement.value) {
        menuPosition.value.x = Math.max(
          8,
          Math.min(menuPosition.value.x, window.innerWidth - menuElement.value.offsetWidth - 8),
        );
      }
    });
    return true;
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '标记保存失败，请重试');
    return false;
  } finally {
    savingMark.value = false;
  }
}

function chooseMark(event: MouseEvent, style: ReaderMarkStyle) {
  // 双击的第二次 click 仅展开色板，不重复提交第一次标记。
  if (event.detail < 2) {
    if (palette.value) palette.value = style;
    void applyMark(style);
  }
}

function openPalette(style: ReaderMarkStyle) {
  palette.value = style;
  void nextTick(positionMenu);
}

function isChosenColor(color: string) {
  return selectedMarks.value.some((mark) => mark.style === palette.value && mark.color === color);
}

function toolColor(style: ReaderMarkStyle) {
  return selectedMarks.value.find((mark) => mark.style === style)?.color || markColors.value[style];
}

async function chooseColor(color: string) {
  const style = palette.value!;
  if (await applyMark(style, color)) markColors.value[style] = color;
}

async function copySelection() {
  if (!selection.value) return;
  try {
    await navigator.clipboard.writeText(selection.value.text);
    closeContextMenu();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '复制失败');
  }
}

function openCollection() {
  contextMenu.value = null;
  collectionVisible.value = true;
}

function dismissMenu(event: Event) {
  if (!(event.target as Element).closest('.reader-context-menu')) closeContextMenu();
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    contextMenu.value = null;
    return;
  }
  if (
    (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') ||
    event.defaultPrevented ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    collectionVisible.value ||
    footnote.value
  ) {
    return;
  }
  const target = event.target as Element | null;
  if (
    target?.closest?.(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="combobox"], [role="listbox"], [role="dialog"]',
    )
  ) {
    return;
  }
  event.preventDefault();
  void turn(event.key === 'ArrowLeft' ? 'prev' : 'next');
}

function queuePosition(position: Omit<ReadingPosition, 'bookId'>) {
  fraction.value = position.fraction;
  chapterTitle.value = position.chapterTitle;
  currentChapterId.value = position.locator.chapterId;
  if (restoring || visitingSource) return;
  pendingPosition = { ...position, bookId: Number(props.bookId) };
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void flushPosition(), 600);
}

async function flushPosition(): Promise<boolean> {
  clearTimeout(saveTimer);
  if (savingPosition) return savingPosition;
  savingPosition = (async () => {
    while (pendingPosition) {
      const snapshot = pendingPosition;
      pendingPosition = undefined;
      try {
        await window.electron.reader.savePosition(snapshot);
        positionError.value = '';
      } catch (cause) {
        pendingPosition ||= snapshot;
        positionError.value = cause instanceof Error ? cause.message : '保存阅读位置失败';
        return false;
      }
    }
    return true;
  })();
  const saved = await savingPosition;
  savingPosition = undefined;
  return saved;
}

async function openBook() {
  const run = ++generation;
  await flushPosition();
  session.value?.close();
  session.value = undefined;
  selection.value = null;
  contextMenu.value = null;
  collectionVisible.value = false;
  collectionNote.value = '';
  loading.value = true;
  error.value = '';
  sourceNotice.value = '';
  restoring = true;
  visitingSource = Boolean(props.sourceEntryId);
  try {
    const source = await window.electron.reader.openDocument(Number(props.bookId));
    if (run !== generation) return;
    title.value = source.title;
    const reader = new ReaderSession(
      source,
      (position) => {
        if (run === generation) queuePosition(position);
      },
      (value) => {
        if (!collectionVisible.value) selection.value = value;
        if (!value) contextMenu.value = null;
      },
      (text) => {
        footnote.value = text;
      },
      (direction) => void turn(direction),
      showContextMenu,
      handleKeydown,
    );
    session.value = reader;
    await reader.open(host.value!);
    if (run !== generation) {
      reader.close();
      return;
    }
    reader.setFontSize(fontSize.value);
    if (props.sourceEntryId) {
      const entry = await window.electron.library.getInspiration(props.sourceEntryId);
      if (run !== generation) return;
      if (entry.bookId !== Number(props.bookId)) throw new Error('摘录不属于当前书籍');
      if (entry.locator) {
        await reader.goTo(entry.locator, true);
        sourceNotice.value = '正在查看摘录原文';
      } else if (entry.chapterId) {
        await reader.goToChapter(entry.chapterId);
        sourceNotice.value = '这条旧摘录仅记录了章节，重新收藏可补充精确位置';
      }
    } else if (props.initialChapterId) {
      await reader.goToChapter(props.initialChapterId);
    } else if (source.position) {
      await reader.goTo(source.position.locator);
    }
  } catch (cause) {
    if (run === generation) error.value = cause instanceof Error ? cause.message : '无法打开书籍';
  } finally {
    if (run === generation) {
      loading.value = false;
      restoring = false;
    }
  }
}

async function turn(direction: 'prev' | 'next') {
  if (loading.value || turning.value || collectionVisible.value || !session.value) return;
  contextMenu.value = null;
  visitingSource = false;
  sourceNotice.value = '';
  turning.value = true;
  try {
    await session.value[direction]();
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '无法翻页');
  } finally {
    turning.value = false;
  }
}

async function changeChapter(id: number) {
  visitingSource = false;
  sourceNotice.value = '';
  try {
    await session.value?.goToChapter(id);
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '无法跳转章节');
  }
}

async function collectSelection() {
  if (!selection.value) return;
  savingCollection.value = true;
  const snapshot = { ...selection.value, locator: { ...selection.value.locator } };
  try {
    await window.electron.library.saveInspiration({
      kind: 'excerpt',
      bookId: Number(props.bookId),

      chapterId: snapshot.chapterId,
      content: snapshot.text,
      locator: snapshot.locator,

      note: collectionNote.value,
    });
    collectionVisible.value = false;
    collectionNote.value = '';
    await session.value?.goTo(snapshot.locator, true);
    session.value?.deselect();
    selection.value = null;
    ElMessage.success('摘录已收录进灵感小簿');
  } catch (cause) {
    ElMessage.error(cause instanceof Error ? cause.message : '收藏失败，请重试');
  } finally {
    savingCollection.value = false;
  }
}

watch(fontSize, (value) => session.value?.setFontSize(value));
watch(
  () => appearance.background,
  () => session.value?.setFontSize(fontSize.value),
);
watch(
  () => [props.bookId, props.sourceEntryId],
  () => void openBook(),
);
onMounted(() => {
  void openBook();
  document.addEventListener('pointerdown', dismissMenu);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('resize', closeContextMenu);
});
function closeContextMenu() {
  contextMenu.value = null;
  palette.value = null;
}
onBeforeRouteLeave(async () => {
  await flushPosition();
});
onBeforeUnmount(() => {
  generation++;
  clearTimeout(saveTimer);
  void flushPosition();
  session.value?.close();
  document.removeEventListener('pointerdown', dismissMenu);
  document.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('resize', closeContextMenu);
});
</script>

<template>
  <section class="reader-container">
    <div class="reader-toolbar">
      <strong>{{ title || '阅读' }}</strong>
      <el-select
        v-model="currentChapterId"
        aria-label="章节目录"
        placeholder="章节目录"
        :disabled="loading"
        :fit-input-width="true"
        popper-class="reader-chapter-dropdown"
        @change="changeChapter"
      >
        <el-option
          v-for="chapter in session?.source.chapters || []"
          :key="chapter.id"
          :label="chapter.title"
          :value="chapter.id"
        />
      </el-select>
      <div class="font-controls">
        <el-button aria-label="缩小字号" :disabled="fontSize <= 12" @click="fontSize -= 2">
          A−
        </el-button>
        <span>{{ fontSize }}</span>
        <el-button aria-label="放大字号" :disabled="fontSize >= 32" @click="fontSize += 2">
          A＋
        </el-button>
      </div>
    </div>
    <p v-if="loading" role="status">正在打开书籍…</p>
    <p v-if="error" class="error-text" role="alert">
      {{ error }} <el-button @click="openBook">重新打开</el-button>
    </p>
    <p v-if="sourceNotice" class="source-notice">{{ sourceNotice }}</p>
    <div
      ref="host"
      class="reader-surface"
      :class="{ 'is-opening': loading }"
      :aria-busy="loading || turning"
      aria-label="书籍正文"
    />
    <Teleport to="body">
      <div
        v-if="contextMenu"
        ref="menuElement"
        class="reader-context-menu"
        role="menu"
        aria-label="选中文字操作"
        :style="{ left: `${menuPosition.x}px`, top: `${menuPosition.y}px` }"
        @pointerdown.prevent
        @contextmenu.prevent
      >
        <div v-if="palette" class="reader-mark-palette" role="group" aria-label="标记颜色">
          <button
            v-for="(color, index) in READER_MARK_COLORS"
            :key="color"
            class="reader-mark-color"
            :style="{ backgroundColor: color }"
            :aria-label="colorNames[index]"
            :aria-pressed="isChosenColor(color)"
            :disabled="savingMark"
            @click="chooseColor(color)"
          >
            {{ isChosenColor(color) ? '✓' : '' }}
          </button>
        </div>
        <div class="reader-selection-actions">
          <button role="menuitem" @click="copySelection">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="8" y="4" width="11" height="14" rx="1" />
              <path d="M15 21H5V8M11 8h5m-5 4h5" />
            </svg>
            <span>复制</span>
          </button>
          <button
            v-for="tool in markTools"
            :key="tool.style"
            role="menuitem"
            :class="{ 'is-active': selectedMarks.some((mark) => mark.style === tool.style) }"
            :style="{ '--mark-color': toolColor(tool.style) }"
            :aria-label="tool.label"
            :title="`${tool.label}：单击标记，双击选颜色`"
            :aria-busy="savingMark"
            @click="chooseMark($event, tool.style)"
            @dblclick="openPalette(tool.style)"
            @keydown.down.prevent="openPalette(tool.style)"
          >
            <span class="reader-mark-icon" :class="`is-${tool.style}`" aria-hidden="true">A</span>
            <span>{{ tool.label }}</span>
          </button>
          <button
            v-if="selectedMarks.length"
            role="menuitem"
            :disabled="savingMark"
            @click="applyMark(null)"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m5 16 7-11 7 11M8 12h8M3 3l18 18M4 20h16" />
            </svg>
            <span>去除标记</span>
          </button>
          <button role="menuitem" @click="openCollection">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 12v8H4V6h8m-3 9 2-5 8-8 3 3-8 8-5 2Z" />
            </svg>
            <span>添加到灵感小簿</span>
          </button>
        </div>
      </div>
    </Teleport>
    <div class="page-navigation">
      <el-button
        :disabled="loading || turning || !session || session.atStart"
        @click="turn('prev')"
      >
        上一页
      </el-button>
      <div class="reading-progress">
        <span :title="chapterTitle">{{ chapterTitle }}</span>
        <small>{{ (fraction * 100).toFixed(1) }}% · 选中文字可标记或收藏</small>
      </div>
      <el-button :disabled="loading || turning || !session || session.atEnd" @click="turn('next')">
        下一页
      </el-button>
    </div>
    <p v-if="positionError" role="alert" class="error-text">
      阅读位置未保存：{{ positionError }}
      <el-button text @click="flushPosition">重试保存</el-button>
    </p>
    <el-dialog
      v-model="collectionVisible"
      title="收藏到灵感小簿"
      width="560px"
      :close-on-click-modal="!savingCollection"
      :close-on-press-escape="!savingCollection"
      :show-close="!savingCollection"
    >
      <blockquote class="collection-quote">{{ selection?.text }}</blockquote>
      <el-input
        v-model="collectionNote"
        type="textarea"
        :rows="4"
        maxlength="10000"
        :disabled="savingCollection"
        placeholder="记下此刻的想法（可选）"
      />
      <template #footer>
        <el-button :disabled="savingCollection" @click="collectionVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingCollection" @click="collectSelection">
          收藏
        </el-button>
      </template>
    </el-dialog>
    <el-dialog
      :model-value="Boolean(footnote)"
      title="注释"
      width="520px"
      @update:model-value="footnote = ''"
    >
      <p class="footnote-content">{{ footnote }}</p>
    </el-dialog>
  </section>
</template>

<style scoped>
.reader-container {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  height: 100%;
  box-sizing: border-box;
  background: var(--reader-surface);
  -webkit-backdrop-filter: blur(var(--reader-blur, 12px));
  backdrop-filter: blur(var(--reader-blur, 12px));
  border: 1px solid var(--app-border);
  border-radius: 10px;
  overflow: hidden;
}
.reader-toolbar {
  flex-shrink: 0;
  display: flex;
  gap: 16px;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--app-border);
  background: var(--reader-chrome);
}
.reader-toolbar strong {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.reader-toolbar .el-select {
  width: clamp(180px, 26vw, 300px);
  flex-shrink: 0;
}
.font-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}
.font-controls .el-button + .el-button {
  margin: 0;
}
.reader-surface {
  flex: 1;
  min-height: 0;
}
.reader-surface :deep(foliate-view)::part(filter) {
  background: transparent !important;
}
.is-opening {
  visibility: hidden;
}
.page-navigation {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-top: 1px solid var(--app-border);
  font-size: 13px;
  color: var(--app-muted);
  background: var(--reader-chrome);
}
.reading-progress {
  min-width: 0;
  flex: 1;
  display: grid;
  gap: 4px;
}
.reading-progress > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.reading-progress small {
  color: var(--app-muted);
  font-size: 11px;
}
.collection-quote,
.footnote-content {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  line-height: 1.8;
}
.collection-quote {
  max-height: 240px;
  overflow: auto;
  margin: 0 0 20px;
  padding: 12px;
  background: var(--app-soft);
}
.source-notice {
  padding: 8px 20px;
  margin: 0;
  color: var(--app-accent);
  background: var(--app-tint);
  font-size: 13px;
}
.error-text {
  color: var(--app-danger);
  padding: 0 20px;
}
@media (max-width: 850px) {
  .reader-toolbar {
    flex-wrap: wrap;
  }
  .reader-toolbar strong {
    flex-basis: 100%;
  }
}
</style>

<style>
.reader-chapter-dropdown .el-select-dropdown__item {
  height: auto;
  min-height: 36px;
  padding: 10px 16px;
  line-height: 1.65;
  white-space: normal;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--app-border);
}
.reader-chapter-dropdown .el-select-dropdown__item.is-selected {
  color: var(--app-accent);
  background: var(--app-tint);
}
.reader-context-menu {
  position: fixed;
  z-index: 2100;
  max-width: calc(100vw - 16px);
  padding: 7px;
  border-radius: 18px;
  background: var(--selection-surface);
  color: var(--selection-text);
  box-shadow: 0 6px 24px #0003;
  user-select: none;
}
.reader-selection-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
}
.reader-context-menu button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-width: 64px;
  padding: 9px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  font: 13px / 1.3 sans-serif;
}
.reader-context-menu svg {
  width: 24px;
  height: 24px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.reader-mark-icon {
  display: inline-block;
  width: 24px;
  height: 24px;
  box-sizing: border-box;
  font:
    24px / 24px Georgia,
    serif;
}
.reader-mark-icon.is-highlight {
  background: #777;
}
.is-active .reader-mark-icon.is-highlight {
  color: #303234;
  background: var(--mark-color);
}
.reader-mark-icon.is-squiggly,
.reader-mark-icon.is-underline {
  text-decoration-line: underline;
  text-decoration-color: var(--mark-color);
  text-decoration-thickness: 2px;
  text-underline-offset: 2px;
}
.reader-mark-icon.is-squiggly {
  text-decoration-style: wavy;
}
.reader-context-menu .reader-mark-palette {
  display: flex;
  justify-content: center;
  gap: 14px;
  padding: 8px 12px 13px;
  border-bottom: 1px solid #ffffff24;
}
.reader-context-menu .reader-mark-color {
  min-width: 0;
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 50%;
  color: #333;
  font-size: 20px;
}
.reader-mark-color[aria-pressed='true'] {
  outline: 2px solid #fff;
  outline-offset: 3px;
}
.reader-context-menu button:hover,
.reader-context-menu button:focus-visible {
  background-color: #ffffff1a;
}
.reader-context-menu button:focus-visible {
  outline: 2px solid #b3d8ff;
  outline-offset: -2px;
}
.reader-context-menu button:disabled {
  cursor: wait;
  opacity: 0.65;
}
</style>

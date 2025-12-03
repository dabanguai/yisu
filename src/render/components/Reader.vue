<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';

const props = defineProps<{
  bookId: number;
  bookPath: string;
  initialChapterId?: string;
}>();

// 排版参数
const fontSize = ref(16);
const lineHeight = ref(1.8);
const titleFontSize = ref(24);
const containerWidth = ref(800);
const containerHeight = ref(600);
const currentPageIndex = ref(0);
const readingIndex = ref(0);

const chapters = ref<any[]>([]);
const currentChapterIndex = ref(0);
const chapterContent = ref('');
const loading = ref(false);
const error = ref('');
const realFootnotes = ref<Array<{ number: number; text: string }>>([]);
const formattedPages = ref<any[]>([]);

ref<Array<any>>([]);
// 章节内容缓存
const chapterCache = ref(
  new Map<
    string,
    {
      content: string;
      pages: any[];
      totalPages: number;
    }
  >(),
);

const currentChapter = computed(() => chapters.value[currentChapterIndex.value]);
const hasPrevChapter = computed(() => currentChapterIndex.value > 0);
const hasNextChapter = computed(() => currentChapterIndex.value < chapters.value.length - 1);

// 当前显示的页面
const currentPage = computed(
  () => formattedPages.value[currentPageIndex.value] || { paragraphs: [] },
);

const totalPages = computed(() => formattedPages.value.length); // 当前章节页数
const totalPageCount = ref(0);

// 计算页面样式
const pageStyle = computed(() => ({
  width: `${containerWidth.value}px`,
  minHeight: `${containerHeight.value}px`,
  fontSize: `${fontSize.value}px`,
  lineHeight: lineHeight.value,
}));

// 处理内容
function processContent(content: string) {
  realFootnotes.value = [];

  // 提取文末注释部分，例如 “[1]这是注释。”
  const footnoteMap: Record<number, string> = {};
  const footnoteRegex = /^\[(\d+)\]\s?([^\n]+)$/gm;
  let match: RegExpExecArray | null = footnoteRegex.exec(content);
  while (match) {
    const number = parseInt(match[1], 10);
    footnoteMap[number] = match[2].trim().replace(/[。．.]+$/, '');

    match = footnoteRegex.exec(content);
  }

  // 移除文末注解部分
  content = content.replace(footnoteRegex, '').trim();

  // 更新全局注脚列表
  realFootnotes.value = Object.entries(footnoteMap).map(([num, text]) => ({
    number: Number.parseInt(num),
    text,
  }));

  return content;
}

// 智能分段
function splitParagraphs(content: string): string[] {
  const paragraphs: string[] = [];
  let currentParagraph = '';

  // 拆分时保留标点
  const sentences = content.split(/([。！？；;])/);

  function isParagraphEnd(sentence: string, nextSentence?: string): boolean {
    const s = sentence.trim();
    const next = nextSentence?.trim() ?? '';

    // 句末标点 + 可选引号
    const paragraphEndings = /[。！？；;]["”']?$/;
    // 注脚标记 [1] [23]
    const refPattern = /^\[\d+\]/;
    // 当前句是否以注脚结尾
    const endsWithRef = /\[\d+\]\s*$/.test(s);

    // 1️⃣ 普通句末符号结尾，且下一句不是注脚开头
    // 2️⃣ 或句尾本身含有注脚（如 "...。[3]"）
    return (paragraphEndings.test(s) && !refPattern.test(next)) || endsWithRef;
  }

  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i].trim();
    if (!sentence) continue;

    currentParagraph += sentence;

    const nextSentence = sentences[i + 1];

    // 检查下一个句子是否属于同一对话（如 "我，我！"）
    const isDialogueContinuation =
      nextSentence?.startsWith('”') || /^[，、…—\-]/.test(nextSentence ?? ''); // 下句以引号开头 // 或以下句为顿号、逗号、破折号等

    if (!isDialogueContinuation && isParagraphEnd(sentence, nextSentence)) {
      if (currentParagraph.trim()) {
        paragraphs.push(currentParagraph.trim());
      }
      currentParagraph = '';
    }
  }

  if (currentParagraph.trim()) {
    paragraphs.push(currentParagraph.trim());
  }

  return paragraphs;
}

// 分页函数
function paginateContent(paragraphs: string[]): any[] {
  const pages: any[] = [];
  let currentPage: any = { paragraphs: [], footnotes: [] };
  let currentHeight = 0;

  const lineHeightPx = fontSize.value * lineHeight.value;
  const titleHeight = titleFontSize.value * lineHeight.value;
  const paragraphSpacing = lineHeightPx * 0.5;
  const availableHeight = containerHeight.value - 120; // 为底部留出注脚空间

  if (paragraphs.length > 0) {
    currentHeight += titleHeight + paragraphSpacing;
  }

  for (const paragraph of paragraphs) {
    // 检查段落中出现的注脚编号
    const footnoteMatches = [...paragraph.matchAll(/\[(\d+)\]/g)].map((m) => parseInt(m[1]));

    const lines = Math.ceil(paragraph.length / 40);
    const paraHeight = lines * lineHeightPx + paragraphSpacing;

    if (currentHeight + paraHeight > availableHeight) {
      // 新页面
      pages.push(currentPage);
      currentPage = { paragraphs: [], footnotes: [] };
      currentHeight = titleHeight > 0 ? titleHeight + paragraphSpacing : 0;
    }

    // 替换为上标
    const processedPara = paragraph.replace(/\[(\d+)\]/g, '<sup class="inline-note">[$1]</sup>');

    currentPage.paragraphs.push(processedPara);

    // 收集本页注脚对应内容
    for (const num of footnoteMatches) {
      const note = realFootnotes.value.find((f) => f.number === num);
      if (note && !currentPage.footnotes.some((f: any) => f.number === num)) {
        currentPage.footnotes.push(note);
      }
    }

    currentHeight += paraHeight;
  }

  if (currentPage.paragraphs.length > 0) {
    pages.push(currentPage);
  }

  return pages;
}

async function loadAndFormatChapter(
  chapter: any,
  useCache: boolean = true,
): Promise<{
  content: string;
  pages: any[];
  totalPages: number;
}> {
  const cacheKey = `${chapter.chapterId}`;
  if (useCache && chapterCache.value.has(cacheKey)) {
    return chapterCache.value.get(cacheKey);
  }

  // 加载内容
  const content = await window.electron.chapter.loadChapterContent(
    chapter.chapterId,
    chapter.bookPath,
  );
  // 处理内容 + 分页
  const processedContent = processContent(content);
  const paragraphs = splitParagraphs(processedContent);
  const pages = paginateContent(paragraphs);
  const result = {
    content: processedContent,
    pages,
    totalPages: pages.length,
  };

  chapterCache.value.set(cacheKey, result);
  return result;
}

// 计算排版
async function calculateLayout() {
  console.log('计算排版');
  if (!currentChapter.value) return;

  try {
    loading.value = true;
    console.log('开始计算排版');
    const { content, pages } = await loadAndFormatChapter(currentChapter.value, false);
    chapterContent.value = content;
    formattedPages.value = pages;
    currentPageIndex.value = 0;

    updateReadingIndex();
  } catch (error) {
    error.value = `排版计算失败: ${error instanceof Error ? error.message : '未知错误'}`;
    console.log(error);
  } finally {
    loading.value = false;
  }
}

// 更新阅读索引
function updateReadingIndex() {
  let accumulatedPages = 0;
  for (let i = 0; i < currentChapterIndex.value; i++) {
    const chapter = chapters.value[i];
    const cacheKey = `${chapter.chapterId}`;
    const cached = chapterCache.value.get(cacheKey);
    if (cached) {
      accumulatedPages += cached.totalPages;
    }
  }
  readingIndex.value = accumulatedPages + currentPageIndex.value;
}

// 翻页功能
async function nextPage() {
  if (currentPageIndex.value < totalPages.value - 1) {
    currentPageIndex.value++;
  } else if (hasNextChapter.value) {
    // 跳转到下一章第一页
    currentChapterIndex.value++;
    await loadCurrentChapterContent();
  }
  updateReadingIndex();
}

function prevPage() {
  if (currentPageIndex.value > 0) {
    currentPageIndex.value--;
  } else if (hasPrevChapter.value) {
    // 跳转到上一章最后一页
    currentChapterIndex.value--;
    loadCurrentChapterContent();
    currentPageIndex.value = totalPages.value - 1;
  }
  updateReadingIndex();
}

// 加载章节
async function loadChapters() {
  try {
    loading.value = true;
    error.value = '';
    chapters.value = await window.electron.chapter.getBookChapters(Number(props.bookId));

    if (props.initialChapterId) {
      const index = chapters.value.findIndex((ch) => ch.id === props.initialChapterId);
      if (index !== -1) {
        currentChapterIndex.value = index;
      }
    } else {
      currentChapterIndex.value = 1;
    }
  } catch (err) {
    error.value = `加载章节列表失败: ${err instanceof Error ? err.message : '未知错误'}`;
  } finally {
    loading.value = false;
  }
}

// 加载当前章节内容
async function loadCurrentChapterContent() {
  await calculateLayout();
}

/**
 * 计算整本书的总页数
 * @returns Promise<number> 返回书籍总页数
 */
async function calculateTotalBookPages(): Promise<number> {
  console.log('calculateTotalBookPages');
  if (!chapters.value || chapters.value.length === 0) {
    console.log('没有章节数据');
    return 0;
  }

  let totalPageCount = 0;

  const loadPromises = chapters.value.map((chapter) =>
    loadAndFormatChapter(chapter).catch((err) => {
      console.log(`加载章节${chapter.title}内容时出错:`, err);
      return { content: '', pages: [], totalPages: 0 };
    }),
  );

  const results = await Promise.all(loadPromises);
  totalPageCount = results.reduce((sum, result) => sum + result.totalPages, 0);
  return totalPageCount;
}

// 监听窗口大小变化
onMounted(() => {
  const updateContainerSize = () => {
    console.log('更新容器大小');
    const container = document.querySelector('.reader-content');
    if (container) {
      const newWidth = Math.min(container.clientWidth, 800);
      const newHeight = window.innerHeight - 200;

      // 只有当尺寸真正改变时才重新排版
      if (newWidth !== containerWidth.value || newHeight !== containerHeight.value) {
        containerWidth.value = newWidth;
        containerHeight.value = newHeight;
        console.log('容器大小:', containerWidth.value, containerHeight.value);

        // 触发重新排版
        if (currentChapter.value) {
          console.log('触发重新排版');
          calculateLayout();
        }
      }
    }
  };

  updateContainerSize();
  window.addEventListener('resize', updateContainerSize);

  loadChapters().then(() => {
    calculateTotalBookPages().then((count) => {
      totalPageCount.value = count;
    });
  });
});

// 监听章节变化，重新计算排版
watch(
  () => currentChapterIndex.value,
  () => {
    if (chapters.value.length > 0) {
      loadCurrentChapterContent();
    }
  },
  { once: true }, // 只执行一次
);
// 监听当前页码变化，更新阅读索引
watch(
  () => currentPageIndex.value,
  () => {
    updateReadingIndex();
  },
);
</script>

<template>
  <div class="reader-container">
    <div v-if="loading" class="loading">加载中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else class="reader-content">
      <!-- 当前页面内容 -->
      <div class="page-container">
        <div class="page" :style="pageStyle">
          <div class="title">
            {{ currentChapter?.title }}
          </div>

          <div class="page-content">
            <template v-for="(paragraph, pIndex) in currentPage.paragraphs" :key="pIndex">
              <p
                class="paragraph"
                :class="{
                  'first-paragraph': pIndex === 0 && currentPageIndex === 0,
                }"
                v-html="paragraph"
              ></p>
            </template>
          </div>

          <!-- 页面底部注脚区域 -->
          <div
            v-if="currentPage.footnotes && currentPage.footnotes.length > 0"
            class="footnotes-section"
          >
            <div class="footnotes-title">注释</div>
            <div class="footnotes-list">
              <div
                v-for="(footnote, index) in currentPage.footnotes"
                :key="index"
                class="footnote-item"
              >
                <sup class="footnote-number">[{{ footnote.number }}]</sup>
                <span class="footnote-text">{{ footnote.text }}</span>
              </div>
            </div>
          </div>

          <!-- 页面底部页码 -->
          <div class="page-number">{{ currentPageIndex + 1 }}</div>
        </div>
      </div>

      <!-- 翻页导航 -->
      <div class="page-navigation">
        <button :disabled="currentPageIndex === 0 && !hasPrevChapter" @click="prevPage">
          上一页
        </button>
        <span class="page-info"> 第 {{ readingIndex + 1 }} 页 / 共 {{ totalPageCount }} 页 </span>
        <button
          :disabled="currentPageIndex === totalPages - 1 && !hasNextChapter"
          @click="nextPage"
        >
          下一页
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 添加相应的样式 */
.chapter-header {
  font-weight: bolder;
  font-size: 18px;
  text-align: center;
  padding: 5px 0;
}

.reader-container {
  max-width: 1000px;
  margin: 0 auto;
  min-height: 80vh;
  display: flex;
  flex-direction: column;
}

.reader-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

/* 翻页导航 */
.page-navigation {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  background: #f8f9fa;
  border-bottom: 1px solid #eaeaea;
}

.page-info {
  font-size: 14px;
  color: #666;
  font-weight: 500;
  text-align: center;
}

.page-navigation button {
  padding: 8px 16px;
  background: #007bff;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.3s;
  min-width: 80px;
}

.page-navigation button:hover:not(:disabled) {
  background: #0056b3;
}

.page-navigation button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

/* 页面容器 */
.page-container {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 20px 20px;
  overflow-y: auto;
}

.page {
  background: #fefefe;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  position: relative;
  box-sizing: border-box;
}

.page-content {
  text-align: left;
}

/* 修改页面内容样式 */
.page-content .paragraph {
  text-align: left;
  line-height: 1.5;
  margin: 0 0 1em 0;
  font-family: 'FZBeiWeiKaiShu', 'Noto Serif SC', serif;
  font-size: 16px;
  /* 调整颜色为更深的灰色 */
  color: #333333;
  /* 增加字重 */
  font-weight: 450;
  text-indent: 2em;
}

.page-number {
  position: absolute;
  bottom: 15px;
  right: 20px;
  font-size: 12px;
  color: #999;
}

/* 注脚区域 */
/* 页面底部注脚样式 */
.footnotes-section {
  position: absolute;
  bottom: 30px;
  left: 40px;
  right: 40px;
  border-top: 1px solid #e5e5e5;
  padding-top: 10px;
  background: linear-gradient(to bottom, transparent 0%, #fafafa 100%);
}

.footnotes-title {
  font-size: 14px;
  font-weight: 600;
  color: #555;
  margin-bottom: 6px;
}

.footnotes-list {
  font-size: 13px;
  color: #555;
  line-height: 1.6;
}

.footnote-item {
  margin-bottom: 4px;
}

.footnote-number {
  color: #007bff;
  font-weight: bold;
  margin-right: 5px;
}

.footnote-text {
  color: #666;
}

.loading,
.error {
  text-align: center;
  padding: 40px;
  font-size: 16px;
}

.error {
  color: #e74c3c;
}

@font-face {
  font-family: 'FZBeiWeiKaiShu';
  src: url('/fonts/FZBeiWeiKaiShu.ttf') format('ttf');
  font-weight: normal;
  font-style: normal;
}
</style>

<style>
/* 页面内容样式 */
.page .title {
  display: block;
  text-align: left;
  font-size: 12px;
  font-weight: normal;
  margin-bottom: 30px;
  line-height: 1.5;
  color: #2c3e50;
  border-bottom: 2px solid #eaeaea;
  padding-bottom: 15px;
}

/* 只有第一个段落的第一个段落不需要缩进 */
.page-content .paragraph.first-paragraph {
  text-indent: 0;
}

/* 文内注解样式 */
.inline-note {
  font-size: 0.75em;
  vertical-align: super;
  color: #666;
  margin: 0 1px;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .reader-container {
    padding: 10px;
  }

  .page {
    padding: 20px;
    margin: 10px;
  }

  .page-navigation {
    flex-direction: column;
    gap: 10px;
  }
}
</style>

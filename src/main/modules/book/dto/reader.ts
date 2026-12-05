import type { ReaderLocator } from '../../../../interface/Reader';

/** IPC 边界校验位置结构；书籍版本和章节归属由业务服务确认。 */
export function validateReaderLocator(locator: ReaderLocator) {
  if (
    !locator ||
    !['epub-cfi', 'text-offset'].includes(locator.type) ||
    typeof locator.bookHash !== 'string' ||
    !/^[a-f0-9]{64}$/.test(locator.bookHash) ||
    typeof locator.value !== 'string' ||
    locator.value.length > 6000 ||
    (locator.chapterId !== undefined &&
      (!Number.isSafeInteger(locator.chapterId) || locator.chapterId < 1))
  ) {
    throw new Error('阅读位置无效');
  }
  if (locator.type === 'epub-cfi') {
    if (!/^epubcfi\([^\r\n]+\)$/.test(locator.value)) throw new Error('EPUB 位置无效');
  } else {
    if (!locator.chapterId || !/^\d{1,9}(?::\d{1,9})?$/.test(locator.value))
      throw new Error('文本位置无效');
    const [start, end = start] = locator.value.split(':').map(Number);
    if (end < start) throw new Error('文本选区无效');
  }
  return locator;
}

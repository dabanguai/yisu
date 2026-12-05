import type { ReaderMark, ReaderMarkStyle } from '../../interface/Reader';

export interface MarkSpan {
  mark: ReaderMark;
  start: number;
  end: number;
}

/** 同类标记覆盖选区时保留两端；两种划线共用一层，马克笔独立。 */
export function replaceMarks(
  spans: MarkSpan[],
  start: number,
  end: number,
  style: ReaderMarkStyle | null,
  slice: (mark: ReaderMark, start: number, end: number) => ReaderMark,
): ReaderMark[] {
  return spans.flatMap(({ mark, start: from, end: to }) => {
    const sameLayer = !style || (style === 'highlight') === (mark.style === 'highlight');
    if (!sameLayer || to <= start || from >= end) return [mark];
    const remaining: ReaderMark[] = [];
    if (from < start) remaining.push(slice(mark, from, start));
    if (to > end) remaining.push(slice(mark, end, to));
    return remaining;
  });
}

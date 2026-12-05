export interface ReaderLocator {
  type: 'epub-cfi' | 'text-offset';
  bookHash: string;
  chapterId?: number;
  value: string;
}

export interface ReaderChapter {
  id: number;
  chapterId: string;
  title: string;
  href: string;
  content?: string;
}

export interface ReadingPosition {
  bookId: number;
  locator: ReaderLocator;
  fraction: number;
  chapterTitle: string;
}

export const READER_MARK_COLORS = ['#ff8799', '#b69aff', '#69b1ff', '#6bd18a', '#ffca7a'] as const;
export type ReaderMarkStyle = 'highlight' | 'squiggly' | 'underline';

export interface ReaderMark {
  locator: ReaderLocator;
  style: ReaderMarkStyle;
  color: string;
}

export interface SaveReaderMarks {
  bookId: number;
  bookHash: string;
  marks: ReaderMark[];
}

export interface ReaderDocument {
  format: 'epub' | 'txt';
  title: string;
  bookHash: string;
  data?: Uint8Array;
  chapters: ReaderChapter[];
  position: ReadingPosition | null;
  marks: ReaderMark[];
}

export interface ReaderAPI {
  openDocument: (bookId: number) => Promise<ReaderDocument>;
  savePosition: (position: ReadingPosition) => Promise<void>;
  saveMarks: (input: SaveReaderMarks) => Promise<void>;
}

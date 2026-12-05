import type { BookVo } from '../api/Vo/book';
import type { ReaderLocator } from './Reader';

export type ResourceSource = 'wikisource' | 'gutenberg';

export interface ResourceKey {
  source: ResourceSource;
  id: string;
}

export interface BookResource extends ResourceKey {
  title: string;
  author: string;
  language: string;
  sourceUrl: string;
  downloadUrl: string;
}

export interface ResourceSearch {
  source: ResourceSource;
  keyword: string;
  page: number;
}

export interface ResourcePage {
  items: BookResource[];
  hasNext: boolean;
}

export interface DownloadedResource {
  fileName: string;
  reused: boolean;
}

export interface WebResourceShare {
  url: string;
  provider: string;
  code: string;
  status: 'unverified' | 'accessible' | 'unavailable' | 'interaction';
  message: string;
}

export interface WebResourceItem {
  id: string;
  title: string;
  sourceUrl: string;
  sourceName: string;
  formats: string[];
  shares: WebResourceShare[];
  message: string;
}

export interface WebResourceBookSearch {
  keyword: string;
  searchQuery: string;
  searchUrl: string;
  status: 'queued' | 'running' | 'waiting' | 'completed' | 'cancelled' | 'failed';
  message: string;
  visited: number;
  total: number;
  items: WebResourceItem[];
}

export interface WebResourceSearchState {
  id: string;
  books: WebResourceBookSearch[];
  activeBookIndex: number;
  status: 'running' | 'waiting' | 'completed' | 'cancelled' | 'failed';
  message: string;
}

export type WebResourceAction = 'show' | 'continue' | 'cancel';

export interface InspirationEntry {
  locator?: ReaderLocator | null;
  sourceEntryIds?: number[] | null;
  id: number;
  kind: 'excerpt' | 'idea';
  title: string;
  content: string;
  note: string;
  bookId: number | null;
  chapterId: number | null;
  bookTitle: string;
  author: string;
  chapterTitle: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaveInspiration {
  locator?: ReaderLocator;
  sourceEntryIds?: number[];
  id?: number;
  kind: 'excerpt' | 'idea';
  title?: string;
  content: string;
  note?: string;
  bookId?: number | null;
  chapterId?: number;
}

export interface InspirationQuery {
  keyword?: string;
  bookId?: number;
  kind?: 'excerpt' | 'idea';
  page: number;
}

export interface InspirationPage {
  items: InspirationEntry[];
  total: number;
  books: Array<{ id: number; title: string }>;
}

export type GenerationKind = 'writing' | 'reading' | 'books';

export interface GenerateInspiration {
  kind: GenerationKind;
  entryIds: number[];
}

export interface Recommendation {
  title: string;
  author: string;
  reason: string;
  outline: string[];
  entryIds: number[];
}

export interface GenerationResult {
  kind: GenerationKind;
  items: Recommendation[];
  sources: InspirationEntry[];
}

export interface BookStorageSettings {
  directory: string;
  defaultDirectory: string;
}

export interface LibraryAPI {
  startWebResourceSearch: (keywords: string[]) => Promise<WebResourceSearchState>;
  getWebResourceSearch: () => Promise<WebResourceSearchState | null>;
  controlWebResourceSearch: (action: WebResourceAction) => Promise<WebResourceSearchState | null>;
  openWebResource: (url: string) => Promise<void>;
  getBookStorage: () => Promise<BookStorageSettings>;
  chooseBookStorage: () => Promise<BookStorageSettings | null>;
  resetBookStorage: () => Promise<BookStorageSettings>;
  searchResources: (query: ResourceSearch) => Promise<ResourcePage>;
  downloadResource: (key: ResourceKey) => Promise<DownloadedResource>;
  revealResource: (key: ResourceKey) => Promise<void>;
  prepareResourceImport: (key: ResourceKey) => Promise<BookVo>;
  listInspirations: (query: InspirationQuery) => Promise<InspirationPage>;
  getInspiration: (id: number) => Promise<InspirationEntry>;
  saveInspiration: (input: SaveInspiration) => Promise<InspirationEntry>;
  deleteInspiration: (id: number) => Promise<void>;
  aiStatus: () => Promise<{ configured: boolean; model: string }>;
  generate: (input: GenerateInspiration) => Promise<GenerationResult>;
}

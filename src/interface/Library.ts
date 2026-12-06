import type { BookVo } from '../api/Vo/book';
import type { ReaderLocator } from './Reader';

export type ResourceSource = 'wikisource' | 'gutenberg';

export interface ResourceKey {
  source: ResourceSource;
  id: string;
}

export interface ResourceDownload extends ResourceKey {
  pendingBookId?: string;
}

export interface ZLibraryOpen {
  keyword: string;
  url?: string;
  pendingBookId?: string;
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
  pendingRemoved?: boolean;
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

export interface InspirationMessage {
  savedEntryId?: number;
  role: 'user' | 'assistant';
  content: string;
  sources?: InspirationEntry[];
}

export interface InspirationConversation {
  id: number;
  title: string;
  kind: GenerationKind | 'chat';
  messages: InspirationMessage[];
  result: GenerationResult | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatInspiration {
  conversationId?: number;
  content: string;
  entryIds: number[];
}

export interface SaveInspirationReply {
  conversationId: number;
  messageIndex: number;
  title: string;
}

export interface GenerationResult {
  conversationId?: number;
  kind: GenerationKind;
  items: Recommendation[];
  sources: InspirationEntry[];
}

export interface BookStorageSettings {
  directory: string;
  defaultDirectory: string;
  directories: string[];
  syncedBooks?: number;
}

export interface LocalBook {
  fileName: string;
  title: string;
  author: string;
  cover: string;
  size: number;
  bookId: number | null;
  error: string;
}

export interface LocalBookPage {
  directory: string;
  items: LocalBook[];
}

export interface LibraryAPI {
  openZLibrary: (input: ZLibraryOpen) => Promise<void>;
  listBookRecommendations: () => Promise<{ id: string; name: string; total: number }[]>;
  getRecommendedBooks: (input: {
    id: string;
    page: number;
    pageSize: number;
  }) => Promise<{ items: RecommendedBook[]; total: number }>;
  listPendingBooks: () => Promise<RecommendedBook[]>;
  addPendingBooks: (books: RecommendedBook[]) => Promise<void>;
  removePendingBook: (id: string) => Promise<void>;
  listLocalBooks: (directory?: string) => Promise<LocalBookPage>;
  prepareLocalBookImport: (fileName: string, directory?: string) => Promise<BookVo>;
  sendLocalBooks: (input: {
    email: string;
    fileNames: string[];
    directory?: string;
  }) => Promise<void>;
  startWebResourceSearch: (keywords: string[]) => Promise<WebResourceSearchState>;
  getWebResourceSearch: () => Promise<WebResourceSearchState | null>;
  controlWebResourceSearch: (action: WebResourceAction) => Promise<WebResourceSearchState | null>;
  openWebResource: (url: string) => Promise<void>;
  getBookStorage: () => Promise<BookStorageSettings>;
  chooseBookStorage: (previousDirectory?: string) => Promise<BookStorageSettings | null>;
  setDefaultBookStorage: (directory: string) => Promise<BookStorageSettings>;
  arrangeBookStorage: (directories: string[]) => Promise<BookStorageSettings>;
  resetBookStorage: () => Promise<BookStorageSettings>;
  searchResources: (query: ResourceSearch) => Promise<ResourcePage>;
  downloadResource: (key: ResourceDownload) => Promise<DownloadedResource>;
  revealResource: (key: ResourceKey) => Promise<void>;
  prepareResourceImport: (key: ResourceKey) => Promise<BookVo>;
  listInspirations: (query: InspirationQuery) => Promise<InspirationPage>;
  getInspiration: (id: number) => Promise<InspirationEntry>;
  saveInspiration: (input: SaveInspiration) => Promise<InspirationEntry>;
  deleteInspiration: (id: number) => Promise<void>;
  listInspirationConversations: (page: number) => Promise<{
    items: Omit<InspirationConversation, 'messages' | 'result'>[];
    total: number;
  }>;
  getInspirationConversation: (id: number) => Promise<InspirationConversation>;
  chatInspiration: (input: ChatInspiration) => Promise<InspirationConversation>;
  saveInspirationReply: (input: SaveInspirationReply) => Promise<InspirationConversation>;
  aiStatus: () => Promise<{ configured: boolean; model: string }>;
  generate: (input: GenerateInspiration) => Promise<GenerationResult>;
}

export interface RecommendedBook {
  id: string;
  title: string;
  author: string;
  cover: string;
  rating: number | null;
}

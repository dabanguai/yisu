import type { ChapterEntity } from '../../main/modules/book/entities/book.entity';
import { ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../../main/electron/ipc.constants';

export function getBookChapters(bookId: number): Promise<ChapterEntity[]> {
  return ipcRenderer.invoke(IPC_CHANNELS.chapter.GET_BOOK_CHAPTERS, bookId);
}

export function loadChapterContent(bookId: number, chapterId: string): Promise<string> {
  return ipcRenderer.invoke(IPC_CHANNELS.chapter.LOAD_CHAPTER_CONTENT, { bookId, chapterId });
}

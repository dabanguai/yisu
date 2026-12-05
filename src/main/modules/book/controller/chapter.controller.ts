import { IpcHandle } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { IPC_CHANNELS } from '../../../electron/ipc.constants';
import { ChapterEntity } from '../entities/book.entity';
import { ChapterService } from '../services/chapter.service';

@Controller()
export class ChapterController {
  constructor(private readonly chapterService: ChapterService) {}

  /**
   * 获取书籍的所有章节（只有元数据，没有内容）
   */
  @IpcHandle(IPC_CHANNELS.chapter.GET_BOOK_CHAPTERS)
  public async getBookChapters(bookId: number): Promise<ChapterEntity[]> {
    console.log('getBookChapters', bookId);
    return this.chapterService.getBookChapters(bookId);
  }

  /**
   * 加载章节内容
   */
  @IpcHandle(IPC_CHANNELS.chapter.LOAD_CHAPTER_CONTENT)
  public async loadChapterContent(input: { bookId: number; chapterId: string }) {
    if (
      !input ||
      !Number.isSafeInteger(input.bookId) ||
      input.bookId < 1 ||
      typeof input.chapterId !== 'string' ||
      !input.chapterId ||
      input.chapterId.length > 100
    ) {
      throw new Error('书籍或章节编号无效');
    }
    return this.chapterService.loadChapterContent(input.bookId, input.chapterId);
  }
}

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
  public async loadChapterContent([chapterId, bookPath]: [string, string]) {
    console.log('loadChapterContent', chapterId, bookPath);
    return this.chapterService.loadChapterContent(chapterId, bookPath);
  }
}

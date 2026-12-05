import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BOOK_CONSTANT } from '../constants/book.constant';
import { BookEntity, ChapterEntity } from '../entities/book.entity';
import { BookParserService } from './bookParser.service';

@Injectable()
export class ChapterService {
  constructor(
    @InjectRepository(ChapterEntity)
    private readonly chapterRepository: Repository<ChapterEntity>,
    @InjectRepository(BookEntity)
    private readonly bookRepository: Repository<BookEntity>,
    private readonly bookParserService: BookParserService,
  ) {}

  private readonly logger = new Logger(ChapterService.name);

  /**
   * 保存书籍章节信息
   * @param bookId 书籍ID
   * @param chaptersData 章节数据
   */
  async saveChapters(bookId: number, chaptersData: any[]): Promise<ChapterEntity[]> {
    const chapters: ChapterEntity[] = [];

    for (let i = 0; i < chaptersData.length; i++) {
      const chapter = chaptersData[i];

      // 计算章节位置信息
      // 注意：对于不同格式的书籍，需要调整计算方式
      const chapterEntity = this.chapterRepository.create({
        bookId,
        chapterId: chapter.id,
        title: chapter.title,
        orderNum: chapter.order,
        depth: chapter.depth || 0,
        // 对于不同格式的书籍，可以有不同的位置计算策略
        startPos: 0, // 初始值，后续可以根据需要更新
        endPos: 0,
        wordCount: chapter.content ? chapter.content.length : 0,
        contentPath: chapter.content,
        hasContent: false, // 默认不存储内容
      });

      chapters.push(chapterEntity);
      this.logger.log('保存章节信息:', chapterEntity);
    }

    return this.chapterRepository.save(chapters);
  }

  /**
   * 按需加载章节内容
   * @param bookId 书籍ID
   * @param chapterId 章节ID
   */
  async loadChapterContent(bookId: number, chapterId: string): Promise<string> {
    const chapter = await this.chapterRepository.findOne({
      where: { bookId, chapterId },
    });
    if (!chapter) {
      throw new Error('章节不存在');
    }
    const book = await this.bookRepository.findOneBy({ id: bookId, isDel: 0 });
    if (!book) throw new Error('书籍不存在');
    const bookPath = book.localPath;

    // 如果内容已缓存，直接返回
    if (chapter.hasContent && chapter.contentPath && fs.existsSync(chapter.contentPath)) {
      return fs.readFileSync(chapter.contentPath, 'utf-8');
    }

    // 检查文件是否存在
    if (!fs.existsSync(bookPath)) {
      throw new Error('书籍文件不存在');
    }

    // 根据文件格式加载章节内容
    const ext = path.extname(bookPath).toLowerCase();
    let content = '';

    if (ext === '.epub') {
      // 对于EPUB格式，从contentPath中提取源路径并加载内容
      if (chapter.contentPath && chapter.contentPath.startsWith('Content from ')) {
        content = await this.bookParserService.getEpubChapterContent(bookPath, chapter.contentPath);
      } else {
        // 如果没有源路径信息，重新解析整本书
        const bookInfo = await this.bookParserService.parseBook(bookPath);
        const targetChapter = bookInfo.chapters.find((c) => c.id === chapterId);

        if (!targetChapter || !targetChapter.content.startsWith('Content from ')) {
          throw new Error('章节内容不存在或格式不支持');
        }

        content = await this.bookParserService.getEpubChapterContent(
          bookPath,
          targetChapter.content,
        );
      }
    } else if (ext === '.txt') {
      // 对于TXT格式，重新解析整本书并提取对应章节
      const bookInfo = await this.bookParserService.parseBook(bookPath);
      const targetChapter = bookInfo.chapters.find((c) => c.id === chapterId);

      if (!targetChapter) {
        throw new Error('章节内容不存在');
      }

      content = targetChapter.content;
    } else {
      throw new Error(`不支持的文件格式: ${ext}`);
    }

    // 缓存章节内容以提高性能
    await this.cacheChapterContent(chapter, content);

    console.log('正文内容', content);
    return content;
  }

  /**
   * 缓存章节内容到文件系统
   * @param chapter 章节实体
   * @param content 章节内容
   */
  private async cacheChapterContent(chapter: ChapterEntity, content: string): Promise<void> {
    try {
      const cacheDir = path.join(BOOK_CONSTANT.CACHE_PATH, 'chapters', chapter.bookId.toString());
      if (!fs.existsSync(cacheDir)) {
        fs.mkdirSync(cacheDir, { recursive: true });
      }

      const contentPath = path.join(cacheDir, `${chapter.id}.txt`);
      fs.writeFileSync(contentPath, content, 'utf-8');

      // 更新章节信息
      chapter.contentPath = contentPath;
      chapter.hasContent = true;
      await this.chapterRepository.save(chapter);
    } catch (error) {
      console.error('缓存章节内容失败:', error);
    }
  }

  /**
   * 获取书籍的所有章节
   * @param bookId 书籍ID
   */
  async getBookChapters(bookId: number): Promise<ChapterEntity[]> {
    return this.chapterRepository.find({
      where: { bookId },
      order: { orderNum: 'ASC' },
    });
  }

  /**
   * 清除章节缓存
   * @param chapterId 章节ID
   */
  async clearChapterCache(chapterId: string): Promise<void> {
    const chapter = await this.chapterRepository.findOne({
      where: { chapterId },
    });

    if (chapter && chapter.hasContent && chapter.contentPath) {
      try {
        if (fs.existsSync(chapter.contentPath)) {
          fs.unlinkSync(chapter.contentPath);
        }

        chapter.hasContent = false;
        chapter.contentPath = null;
        await this.chapterRepository.save(chapter);
      } catch (error) {
        console.error('清除章节缓存失败:', error);
      }
    }
  }
}

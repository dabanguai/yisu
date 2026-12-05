import type {
  ReaderDocument,
  ReadingPosition,
  SaveReaderMarks,
} from '../../../../interface/Reader';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BookEntity, ChapterEntity, ProgressEntity } from '../entities/book.entity';
import { ReaderMarksEntity } from '../entities/reader-marks.entity';
import { BookParserService } from './bookParser.service';

@Injectable()
export class ReaderService {
  constructor(
    @InjectRepository(BookEntity) private readonly books: Repository<BookEntity>,
    @InjectRepository(ChapterEntity) private readonly chapters: Repository<ChapterEntity>,
    @InjectRepository(ProgressEntity) private readonly progress: Repository<ProgressEntity>,
    private readonly parser: BookParserService,
    @InjectRepository(ReaderMarksEntity) private readonly marks: Repository<ReaderMarksEntity>,
  ) {}

  async openDocument(bookId: number): Promise<ReaderDocument> {
    const book = await this.books.findOneBy({ id: bookId, isDel: 0 });
    if (!book) throw new Error('书籍不存在或已删除');
    const format = extname(book.localPath).toLowerCase().slice(1);
    if (format !== 'epub' && format !== 'txt') throw new Error('阅读器目前支持 EPUB 和 TXT');
    // 用文件实际哈希约束位置，原文件被替换后不能把旧锚点套到新版本。
    const bookHash = await this.parser.calculateFileHash(book.localPath);
    if (bookHash !== book.bookHashId) throw new Error('书籍文件已变化，请重新导入后阅读');
    const parsed = await this.parser.parseBook(book.localPath);
    const chapters = await this.chapters.find({ where: { bookId }, order: { orderNum: 'ASC' } });
    const saved = await this.progress.findOne({
      where: { bookId, userId: '1' },
      order: { id: 'DESC' },
    });
    const marked = await this.marks.findOneBy({ bookId });
    return {
      format,
      title: book.title,

      bookHash,
      marks: marked?.bookHash === bookHash ? marked.marks : [],
      ...(format === 'epub' ? { data: new Uint8Array(await readFile(book.localPath)) } : {}),
      chapters: chapters.map((chapter) => {
        const original = parsed.chapters.find((item) => item.id === chapter.chapterId);
        return {
          id: chapter.id,
          chapterId: chapter.chapterId,

          title: chapter.title,
          href:
            format === 'epub'
              ? (original?.content || '').replace(/^Content from /, '')
              : chapter.chapterId,
          ...(format === 'txt' ? { content: original?.content || '' } : {}),
        };
      }),
      position:
        saved?.locator?.bookHash === bookHash
          ? {
              bookId,
              locator: saved.locator,
              fraction: saved.progress,
              chapterTitle: saved.chapterTitle || '',
            }
          : null,
    };
  }

  async saveMarks(input: SaveReaderMarks) {
    const book = await this.books.findOneBy({ id: input.bookId, isDel: 0 });
    if (!book) throw new Error('书籍不存在或已删除');
    const type = extname(book.localPath).toLowerCase() === '.epub' ? 'epub-cfi' : 'text-offset';
    if (
      book.bookHashId !== input.bookHash ||
      input.marks.some(
        (mark) => mark.locator.bookHash !== input.bookHash || mark.locator.type !== type,
      )
    ) {
      throw new Error('标记与书籍版本不一致');
    }
    const chapters = await this.chapters.find({ where: { bookId: book.id } });
    const owned = new Set(chapters.map((chapter) => chapter.id));
    if (input.marks.some((mark) => !owned.has(mark.locator.chapterId!)))
      throw new Error('标记不属于当前书籍');
    await this.marks.save(this.marks.create(input));
  }

  async savePosition(input: ReadingPosition) {
    const book = await this.books.findOneBy({ id: input.bookId, isDel: 0 });
    if (!book) throw new Error('书籍不存在或已删除');
    if (
      input.locator.bookHash !== book.bookHashId ||
      (extname(book.localPath).toLowerCase() === '.epub') !== (input.locator.type === 'epub-cfi')
    ) {
      throw new Error('阅读位置与书籍版本不一致');
    }
    if (input.locator.chapterId) {
      const chapter = await this.chapters.findOneBy({
        id: input.locator.chapterId,
        bookId: book.id,
      });
      if (!chapter) throw new Error('阅读位置不属于当前书籍');
    }
    const existing = await this.progress.findOne({
      where: { bookId: book.id, userId: '1' },
      order: { id: 'DESC' },
    });
    const record = existing || this.progress.create({ bookId: book.id, userId: '1', duration: 0 });
    Object.assign(record, {
      locator: input.locator,

      progress: input.fraction,
      positionType: input.locator.type === 'epub-cfi' ? 'cfi' : 'char',
      positionValue:
        input.locator.type === 'text-offset'
          ? Number(input.locator.value.split(':')[0])
          : input.fraction,
      chapterTitle: input.chapterTitle,

      lastRead: new Date(),
    });
    await this.progress.save(record);
  }
}

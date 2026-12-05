import type { InspirationQuery, SaveInspiration } from '../../../../interface/Library';
import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { BookEntity, ChapterEntity } from '../../book/entities/book.entity';
import { InspirationEntity } from '../entities/inspiration.entity';

@Injectable()
export class InspirationService {
  constructor(
    @InjectRepository(InspirationEntity) private readonly entries: Repository<InspirationEntity>,
    @InjectRepository(BookEntity) private readonly books: Repository<BookEntity>,
    @InjectRepository(ChapterEntity) private readonly chapters: Repository<ChapterEntity>,
  ) {}

  async list(query: InspirationQuery) {
    const builder = this.entries.createQueryBuilder('entry');
    if (query.keyword) {
      builder.andWhere(
        '(entry.title LIKE :keyword OR entry.content LIKE :keyword OR entry.note LIKE :keyword)',
        {
          keyword: `%${query.keyword.replace(/[\\%_]/g, '\\$&')}%`,
        },
      );
    }
    if (query.bookId) builder.andWhere('entry.book_id = :bookId', { bookId: query.bookId });
    if (query.kind) builder.andWhere('entry.kind = :kind', { kind: query.kind });
    const [items, total] = await builder
      .orderBy('entry.created_at', 'DESC')
      .addOrderBy('entry.id', 'DESC')
      .skip((query.page - 1) * 20)
      .take(20)
      .getManyAndCount();
    // 筛选选项来自整个小簿，不受当前分页、关键词和内容类型影响。
    const books = await this.entries
      .createQueryBuilder('entry')
      .select('entry.book_id', 'id')
      .addSelect('MAX(entry.book_title)', 'title')
      .where('entry.book_id IS NOT NULL')
      .groupBy('entry.book_id')
      .orderBy('title', 'ASC')
      .getRawMany();
    return {
      items: items.map((entry) => this.toView(entry)),
      total,
      books: books.map((book) => ({ id: Number(book.id), title: book.title })),
    };
  }

  async get(id: number) {
    const entry = await this.entries.findOneBy({ id });
    if (!entry) throw new Error('这条灵感已删除或不存在');
    return this.toView(entry);
  }

  async save(input: SaveInspiration) {
    if (input.id) {
      const entry = await this.entries.findOneByOrFail({ id: input.id });
      // 摘录原文及来源保持不变，只有备注可编辑。
      if (entry.kind === 'idea') {
        entry.title = input.title || '';
        entry.content = input.content;
        if (input.bookId !== undefined && input.bookId !== entry.bookId)
          await this.setIdeaBook(entry, input.bookId);
      }
      entry.note = input.note || '';
      return this.toView(await this.entries.save(entry));
    }

    const entry = this.entries.create({
      kind: input.kind,
      title: input.title || '',
      content: input.content,

      note: input.note || '',
      bookId: null,
      chapterId: null,
      excerptHash: null,
      bookTitle: '',
      author: '',

      chapterTitle: '',
      locator: null,
      sourceEntryIds: null,
    });
    if (input.kind === 'excerpt') {
      const chapter = await this.chapters.findOne({
        where: { id: input.chapterId, bookId: input.bookId },
      });
      const book = await this.books.findOneBy({ id: input.bookId, isDel: 0 });
      if (!chapter || !book) throw new Error('摘录所属书籍或章节不存在');
      if (input.locator && input.locator.bookHash !== book.bookHashId)
        throw new Error('书籍版本与摘录位置不一致，请重新打开书籍');
      entry.bookId = book.id;
      entry.chapterId = chapter.id;
      entry.bookTitle = book.title;
      entry.author = book.authorName;
      entry.chapterTitle = chapter.title;
      entry.locator = input.locator || null;
      entry.excerptHash = createHash('sha256').update(input.content).digest('hex');
      // 使用唯一约束保证连续点击或并发收藏不会生成重复记录，也不会覆盖原有备注。
      await this.entries
        .createQueryBuilder()
        .insert()
        .values(entry)
        .orIgnore()
        .updateEntity(false)
        .execute();
      const saved = await this.entries.findOneByOrFail({
        bookId: entry.bookId,
        chapterId: entry.chapterId,

        excerptHash: entry.excerptHash,
      });
      // 旧摘录再次收藏时补充定位，原文及读者备注仍保持原值。
      if (!saved.locator && entry.locator) {
        await this.entries.update({ id: saved.id, locator: IsNull() }, { locator: entry.locator });
        return this.toView(await this.entries.findOneByOrFail({ id: saved.id }));
      }
      return this.toView(saved);
    }
    if (input.sourceEntryIds?.length) {
      const sources = await this.selected([...new Set(input.sourceEntryIds)]);
      entry.sourceEntryIds = sources.map((source) => source.id);
    }
    await this.setIdeaBook(entry, input.bookId ?? null);
    return this.toView(await this.entries.save(entry));
  }

  private async setIdeaBook(entry: InspirationEntity, bookId: number | null) {
    const book = bookId === null ? null : await this.books.findOneBy({ id: bookId, isDel: 0 });
    if (bookId !== null && !book) throw new Error('关联书籍已删除或不存在，请重新选择');
    entry.bookId = book?.id ?? null;
    entry.bookTitle = book?.title || '';
    entry.author = book?.authorName || '';
  }

  async remove(id: number) {
    await this.entries.delete(id);
  }

  async selected(ids: number[]) {
    const entries = await this.entries.findBy({ id: In(ids) });
    if (entries.length !== ids.length) throw new Error('部分灵感已删除，请刷新后重新选择');
    const ordered = ids.map((id) => entries.find((entry) => entry.id === id)!);
    if (
      ordered.reduce(
        (total, entry) =>
          total +
          [
            entry.title,
            entry.content,
            entry.note,
            entry.bookTitle,
            entry.author,
            entry.chapterTitle,
          ].reduce((length, value) => length + (value?.length || 0), 0),
        0,
      ) > 40000
    ) {
      throw new Error('所选资料及来源信息超过 40000 字，请减少条目后生成');
    }
    return ordered.map((entry) => this.toView(entry));
  }

  private toView(entry: InspirationEntity) {
    const { excerptHash: _hash, ...view } = entry;
    return {
      ...view,
      createdAt: entry.createdAt.toISOString(),
      updatedAt: entry.updatedAt.toISOString(),
    };
  }
}

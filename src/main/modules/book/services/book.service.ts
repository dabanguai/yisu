import type { CategoryNode, DeleteBook } from '../../../../interface/Book';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { Repository } from 'typeorm';
import { BookDisplayVo, BookVo } from '../../../../api/Vo/book';
import { buildCategoryTree } from '../../../utils/buildCategoryTree';
import { InspirationEntity } from '../../library/entities/inspiration.entity';
import { DELETED_USE, NORMAL_USE } from '../constant/common';
import { AddBookDto } from '../dto/addBookDto';
import { BookEntity, CategoryEntity, ProgressEntity } from '../entities/book.entity';
import { ReaderMarksEntity } from '../entities/reader-marks.entity';
import { BookParserService } from './bookParser.service';
import { CatalogService } from './catalog.service';
import { ChapterService } from './chapter.service';

@Injectable()
export class BookService {
  constructor(
    @InjectRepository(BookEntity)
    private readonly bookRepository: Repository<BookEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepository: Repository<CategoryEntity>,
    @InjectRepository(ProgressEntity)
    private readonly progressRepository: Repository<ProgressEntity>,
    private readonly bookParserService: BookParserService,
    private chapterService: ChapterService,
    private readonly catalog: CatalogService,
  ) {}

  private readonly logger = new Logger(BookService.name);

  /**
   * 根据书架分类 获取所有书籍 [用于首页展示]
   */
  async listBookDisplay(): Promise<BookDisplayVo[]> {
    const bookList = await this.bookRepository.find({
      where: {
        isDel: NORMAL_USE,
      },
    });
    return plainToInstance(BookDisplayVo, bookList);
  }

  /**
   * 获取所有分类
   */
  async listBookCategory(): Promise<CategoryNode[]> {
    const categoryList = await this.categoryRepository.find({
      where: {
        isDel: NORMAL_USE,
      },
    });
    return buildCategoryTree(categoryList);
  }

  /**
   * 添加书籍
   * @param bookDto
   */
  async addBook(bookDto: AddBookDto): Promise<BookDisplayVo> {
    this.logger.log('开始添加书籍...', bookDto);
    const fileHash = bookDto.fileHash;

    // 3. 检查书籍是否已存在
    const existingBook = await this.bookRepository.findOne({
      where: { bookHashId: fileHash },
    });
    if (existingBook) {
      // 同一文件重新导入时沿用书籍和章节编号，接回保留的摘录与划词记录。
      if (
        existingBook.isDel === DELETED_USE ||
        (bookDto.filePath && bookDto.filePath !== existingBook.localPath)
      ) {
        existingBook.isDel = NORMAL_USE;
        existingBook.localPath = bookDto.filePath || existingBook.localPath;
        await this.bookRepository.save(existingBook);
      }
      this.logger.debug('书籍已存在，跳过添加');
      return plainToInstance(BookDisplayVo, existingBook);
    }

    await this.catalog.validatePlacement(bookDto.shelfId || 0, bookDto.category || '');

    // 在添加书籍时获取章节信息，避免在 openFileDialog 时就进行大文本IO
    let chapters = [];
    if (bookDto.filePath) {
      try {
        // 解析书籍获取章节信息
        const bookInfo = await this.bookParserService.parseBook(bookDto.filePath);
        chapters = bookInfo.chapters || [];

        // 这里可以添加章节存储逻辑，例如保存到数据库或文件系统
        // 注意：对于大文件，可以考虑只保存章节标题和位置，不保存完整内容
        // 示例：可以提取章节标题等基本信息，而不是完整内容
        chapters.map((ch) => ({
          id: ch.id,
          title: ch.title,
          order: ch.order,
        }));
        this.logger.debug(`成功解析书籍章节，共 ${chapters.length} 章`);
      } catch (error) {
        this.logger.error(`解析章节信息失败: ${error}`);
      }
    }

    // 7. 创建书籍实体
    const bookEntity = this.bookRepository.create({
      bookHashId: fileHash,
      title: bookDto.name || '未知',
      category: bookDto.category || '其他',
      shelfId: bookDto.shelfId || 0,
      authorName: bookDto.authorName || '未知作者',
      coverImg: bookDto.coverImg || '',
      localPath: bookDto.filePath || '',
      content: '',
    });
    // 8. 保存书籍到数据库
    const savedBook = await this.bookRepository.save(bookEntity);

    // 9. 创建初始阅读进度
    const progressEntity = this.progressRepository.create({
      bookId: savedBook.id,
      userId: '1',
      positionType: 'percentage',
      positionValue: 0,
      progress: 0,
      lastRead: new Date(),
    });
    await this.progressRepository.save(progressEntity);

    // 存储章节信息（这里需要您根据实际情况实现）
    if (chapters.length > 0 && bookDto.filePath) {
      this.logger.debug('开始保存章节信息...', chapters[0]);
      await this.chapterService.saveChapters(savedBook.id, chapters);
    }
    return plainToInstance(BookDisplayVo, bookEntity);
  }

  /** 按文件内容接回已导入的书籍，保留书籍编号、章节与阅读记录。 */
  async syncLocalPaths(directory: string): Promise<number> {
    const imported = await this.bookRepository.find({ where: { isDel: NORMAL_USE } });
    const root = await fs.promises.realpath(directory);
    const entries = await fs.promises.readdir(root, { recursive: true });
    const updates = new Map<number, string>();
    for (const entry of entries.sort()) {
      if (!['.epub', '.txt', '.pdf'].includes(path.extname(entry).toLowerCase())) continue;
      const file = await fs.promises.realpath(path.join(root, entry));
      const relative = path.relative(root, file);
      if (relative.startsWith(`..${path.sep}`) || relative === '..' || path.isAbsolute(relative))
        continue;
      if (!(await fs.promises.stat(file)).isFile()) continue;
      const hash = await this.bookParserService.calculateFileHash(file);
      for (const book of imported) {
        if (book.bookHashId === hash && !updates.has(book.id)) updates.set(book.id, file);
      }
    }
    const changed = imported.filter(
      (book) => updates.has(book.id) && book.localPath !== updates.get(book.id),
    );
    await this.bookRepository.manager.transaction(async (manager) => {
      for (const book of changed) {
        await manager.update(BookEntity, book.id, { localPath: updates.get(book.id) });
      }
    });
    return changed.length;
  }

  /**
   * 打开文件对话框
   */
  async openFileDialog(): Promise<BookVo> {
    // 创建一个对话框，用于选择文件
    const bookPaths = await require('electron').dialog.showOpenDialog({
      title: '选择书籍文件',
      properties: ['openFile'],
      filters: [{ name: 'Book Files', extensions: ['epub', 'pdf', 'txt'] }],
    });

    const bookPath = bookPaths.filePaths[0];
    if (bookPaths.canceled || !bookPath) return null;
    return this.prepareBookFile(bookPath);
  }

  /** 文件选择与资源下载共用元数据解析和哈希计算。 */
  async prepareBookFile(bookPath: string): Promise<BookVo> {
    // 1. 验证文件存在且可读
    if (!fs.existsSync(bookPath)) {
      throw new Error(`文件不存在: ${bookPath}`);
    }

    // 2. 计算文件哈希作为唯一ID
    const fileHash = await this.bookParserService.calculateFileHash(bookPath);
    this.logger.debug('开始计算文件哈希...');

    // 4. 解析书籍信息
    const bookInfo = await this.bookParserService.parseBook(bookPath);
    this.logger.debug('成功解析书籍信息...', bookInfo);

    // 6. 提取封面图片（如果有）
    const coverPath = await this.bookParserService.extractCoverImage(bookPath, fileHash);
    this.logger.debug('成功提取封面图片...', coverPath);

    const title = bookInfo.title || path.basename(bookPath, path.extname(bookPath));
    const author = bookInfo.author || '未知作者';
    const publisher = bookInfo.publisher || '';
    const description = bookInfo.description || '';

    const bookVo = new BookVo();
    bookVo.title = title;
    bookVo.author = author;
    bookVo.publisher = publisher;
    bookVo.description = description;
    bookVo.coverPath = coverPath;
    bookVo.bookPath = bookPath;
    bookVo.language = bookInfo.language || 'en';
    bookVo.fileHash = fileHash;
    this.logger.log('创建书籍信息...', bookVo);
    return bookVo;
  }

  /**
   * 获取书籍路径
   */
  async getBooKPath(bookId: number) {
    const book: BookEntity = await this.bookRepository.findOneBy({
      id: bookId,
    });
    return book.localPath;
  }

  async deleteBook(input: DeleteBook): Promise<void> {
    await this.bookRepository.manager.transaction(async (manager) => {
      const books = manager.getRepository(BookEntity);
      const book = await books.findOne({
        where: { id: input.bookId, isDel: NORMAL_USE },
        lock: { mode: 'pessimistic_write' },
      });
      if (!book) throw new Error('书籍不存在或已删除');
      if (input.deleteNotes) {
        await manager.getRepository(InspirationEntity).delete({ bookId: book.id });
        await manager.getRepository(ReaderMarksEntity).delete({ bookId: book.id });
      }
      // 保留章节与阅读位置供重新导入使用；本地原书文件不随书架记录删除。
      await books.update(book.id, { isDel: DELETED_USE });
    });
  }
}

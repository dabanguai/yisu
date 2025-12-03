import type { CategoryNode } from '../../../../interface/Book';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { Repository } from 'typeorm';
import { BookDisplayVo, BookVo } from '../../../../api/Vo/book';
import { buildCategoryTree } from '../../../utils/buildCategoryTree';
import { NORMAL_USE } from '../constant/common';
import { AddBookDto } from '../dto/addBookDto';
import { BookEntity, CategoryEntity, ProgressEntity } from '../entities/book.entity';
import { BookParserService } from './bookParser.service';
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
    const existingBookHashId = await this.bookRepository.findOne({
      select: ['bookHashId'], // 使用实体属性名
      where: { bookHashId: fileHash },
    });
    if (existingBookHashId) {
      this.logger.debug('书籍已存在，跳过添加');
      const existingBook = await this.bookRepository.findOne({
        where: { bookHashId: fileHash },
      });
      return plainToInstance(BookDisplayVo, existingBook);
    }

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
}

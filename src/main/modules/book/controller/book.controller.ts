import type { CategoryNode } from '../../../../interface/Book';
import { IpcHandle } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { BookDisplayVo, BookVo } from '../../../../api/Vo/book';
import { IPC_CHANNELS } from '../../../electron/ipc.constants';
import { AddBookDto } from '../dto/addBookDto';
import { BookService } from '../services/book.service';

@Controller()
export class BookController {
  constructor(private readonly bookService: BookService) {}

  /**
   * 根据书架分类 获取所有书籍 [用于首页展示]
   */
  @IpcHandle(IPC_CHANNELS.book.LIST_BOOK_DISPLAY)
  public listBookDisplay(): Promise<BookDisplayVo[]> {
    return this.bookService.listBookDisplay();
  }

  /**
   * 获取所有书籍分类
   */
  @IpcHandle(IPC_CHANNELS.book.LIST_BOOK_CATEGORY)
  public listBookCategory(): Promise<CategoryNode[]> {
    return this.bookService.listBookCategory();
  }

  /**
   * 打开文件对话框
   */
  @IpcHandle(IPC_CHANNELS.book.OPEN_FILE_DIALOG)
  public openFileDialog(): Promise<BookVo> {
    return this.bookService.openFileDialog();
  }

  /**
   * 添加书籍
   * @param bookDto
   */
  @IpcHandle(IPC_CHANNELS.book.ADD_BOOK)
  public addBook(bookDto: AddBookDto): Promise<BookDisplayVo> {
    return this.bookService.addBook(bookDto);
  }

  @IpcHandle(IPC_CHANNELS.book.GET_BOOK_PATH)
  public getBooKPath(bookId: number): Promise<string> {
    return this.bookService.getBooKPath(bookId);
  }
}

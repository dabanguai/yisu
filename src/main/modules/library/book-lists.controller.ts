import type { RecommendedBook } from '../../../interface/Library';
import { IpcHandle } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { IPC_CHANNELS } from '../../electron/ipc.constants';
import { BookListsService } from './services/book-lists.service';

function bookId(id: unknown): asserts id is string {
  if (typeof id !== 'string' || !/^\d{1,32}$/.test(id)) throw new Error('图书编号无效');
}

@Controller()
export class BookListsController {
  constructor(private readonly lists: BookListsService) {}

  @IpcHandle(IPC_CHANNELS.library.LIST_BOOK_RECOMMENDATIONS)
  list() {
    return this.lists.lists();
  }

  @IpcHandle(IPC_CHANNELS.library.GET_RECOMMENDED_BOOKS)
  books(input: { id: string; page: number; pageSize: number }) {
    if (
      !input ||
      typeof input.id !== 'string' ||
      !/^[\w-]{1,100}$/.test(input.id) ||
      !Number.isSafeInteger(input.page) ||
      input.page < 1 ||
      input.page > 1000 ||
      !Number.isSafeInteger(input.pageSize) ||
      input.pageSize < 1 ||
      input.pageSize > 100
    ) {
      throw new Error('书单或页码无效');
    }
    return this.lists.books(input.id, input.page, input.pageSize);
  }

  @IpcHandle(IPC_CHANNELS.library.LIST_PENDING_BOOKS)
  pending() {
    return this.lists.listPending();
  }

  @IpcHandle(IPC_CHANNELS.library.ADD_PENDING_BOOKS)
  add(books: RecommendedBook[]) {
    if (!Array.isArray(books) || !books.length || books.length > 100)
      throw new Error('每次请选择 1～100 本书');
    const selected = books.map((book) => {
      if (!book) throw new Error('书目信息无效');
      bookId(book.id);
      if (
        typeof book.title !== 'string' ||
        !book.title.trim() ||
        book.title.length > 255 ||
        typeof book.author !== 'string' ||
        book.author.length > 500 ||
        typeof book.cover !== 'string' ||
        book.cover.length > 2048 ||
        (book.cover && !/^https:\/\/img\d+\.doubanio\.com\//.test(book.cover)) ||
        (book.rating !== null &&
          (!Number.isFinite(book.rating) || book.rating < 0 || book.rating > 10))
      ) {
        throw new Error('书目信息无效');
      }
      return {
        id: book.id,
        title: book.title.trim(),
        author: book.author.trim(),
        cover: book.cover,
        rating: book.rating,
      };
    });
    return this.lists.addPending(selected);
  }

  @IpcHandle(IPC_CHANNELS.library.REMOVE_PENDING_BOOK)
  remove(id: string) {
    bookId(id);
    return this.lists.removePending(id);
  }
}

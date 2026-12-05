import type { BookDisplayVo } from '../../api/Vo/book';
import type {
  BookPlacement,
  CategoryNode,
  DeleteBook,
  SaveCatalogItem,
  ShelfItem,
} from '../../interface/Book';
import type { AddBookDto } from '../../main/modules/book/dto/addBookDto';
import { ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../../main/electron/ipc.constants';

export function listShelves(): Promise<ShelfItem[]> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.LIST_SHELVES);
}
export function saveShelf(input: SaveCatalogItem): Promise<ShelfItem> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.SAVE_SHELF, input);
}
export function deleteShelf(id: number): Promise<void> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.DELETE_SHELF, id);
}
export function saveCategory(input: SaveCatalogItem): Promise<void> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.SAVE_CATEGORY, input);
}
export function deleteCategory(id: number): Promise<void> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.DELETE_CATEGORY, id);
}
export function placeBook(input: BookPlacement): Promise<void> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.PLACE_BOOK, input);
}

export function deleteBook(input: DeleteBook): Promise<void> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.DELETE_BOOK, input);
}

export function listBookDisplay(): Promise<BookDisplayVo[]> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.LIST_BOOK_DISPLAY);
}

export function listBookCategory(): Promise<CategoryNode[]> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.LIST_BOOK_CATEGORY);
}

export function addBook(bookDto: AddBookDto): Promise<BookDisplayVo> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.ADD_BOOK, bookDto);
}

export function openFileDialog() {
  return ipcRenderer.invoke(IPC_CHANNELS.book.OPEN_FILE_DIALOG);
}

/**
 * 获取书籍路径 [以便加载文章内容]
 * @param bookId
 */
export function getBooKPath(bookId: number): Promise<string> {
  return ipcRenderer.invoke(IPC_CHANNELS.book.GET_BOOK_PATH, bookId);
}

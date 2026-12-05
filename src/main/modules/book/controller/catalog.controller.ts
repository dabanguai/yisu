import type { BookPlacement, SaveCatalogItem } from '../../../../interface/Book';
import { IpcHandle } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { IPC_CHANNELS } from '../../../electron/ipc.constants';
import { CatalogService } from '../services/catalog.service';

function validateId(id: number, allowZero = false) {
  if (!Number.isSafeInteger(id) || id < (allowZero ? 0 : 1)) throw new Error('编号无效');
}

function validateItem(input: SaveCatalogItem) {
  if (
    !input ||
    typeof input.name !== 'string' ||
    !input.name.trim() ||
    input.name.trim().length > 100
  ) {
    throw new Error('名称需为 1 至 100 个字符');
  }
  if (input.id !== undefined) validateId(input.id);
  if (input.parentId !== undefined) validateId(input.parentId, true);
  return { ...input, name: input.name.trim() };
}

export function validateAssignment(input: { shelfId?: number; category?: string }) {
  if (input.shelfId !== undefined) validateId(input.shelfId, true);
  if (
    input.category !== undefined &&
    (typeof input.category !== 'string' ||
      input.category.length > 100 ||
      (input.category && input.category !== '其他' && !/^\d+(?:\/\d+)*$/.test(input.category)))
  ) {
    throw new Error('分类路径无效');
  }
}

@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @IpcHandle(IPC_CHANNELS.book.LIST_SHELVES)
  listShelves() {
    return this.catalog.listShelves();
  }

  @IpcHandle(IPC_CHANNELS.book.SAVE_SHELF)
  saveShelf(input: SaveCatalogItem) {
    return this.catalog.saveShelf(validateItem(input));
  }

  @IpcHandle(IPC_CHANNELS.book.DELETE_SHELF)
  deleteShelf(id: number) {
    validateId(id);
    return this.catalog.deleteShelf(id);
  }

  @IpcHandle(IPC_CHANNELS.book.SAVE_CATEGORY)
  saveCategory(input: SaveCatalogItem) {
    return this.catalog.saveCategory(validateItem(input));
  }

  @IpcHandle(IPC_CHANNELS.book.DELETE_CATEGORY)
  deleteCategory(id: number) {
    validateId(id);
    return this.catalog.deleteCategory(id);
  }

  @IpcHandle(IPC_CHANNELS.book.PLACE_BOOK)
  placeBook(input: BookPlacement) {
    if (!input) throw new Error('书籍归属不能为空');
    validateId(input.bookId);
    validateAssignment(input);
    if (input.shelfId === undefined || input.category === undefined)
      throw new Error('书籍归属不完整');
    return this.catalog.placeBook(input);
  }
}

import { IpcHandle } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { isKindleEmail } from '../../../interface/Kindle';
import { IPC_CHANNELS } from '../../electron/ipc.constants';
import { LocalBooksService } from './services/local-books.service';

function fileName(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value || value.length > 4096 || /[\r\n\0]/.test(value))
    throw new Error('书籍文件名无效，请刷新后重试');
}

@Controller()
export class LocalBooksController {
  constructor(private readonly books: LocalBooksService) {}

  @IpcHandle(IPC_CHANNELS.library.LIST_LOCAL_BOOKS)
  list(directory?: string) {
    if (directory !== undefined) fileName(directory);
    return this.books.list(directory);
  }

  @IpcHandle(IPC_CHANNELS.library.PREPARE_LOCAL_BOOK_IMPORT)
  prepare(name: string, directory?: string) {
    fileName(name);
    if (directory !== undefined) fileName(directory);
    return this.books.prepare(name, directory);
  }

  @IpcHandle(IPC_CHANNELS.library.SEND_LOCAL_BOOKS)
  send(input: { email: string; fileNames: string[]; directory?: string }) {
    if (!input || typeof input.email !== 'string' || !isKindleEmail(input.email.trim()))
      throw new Error('请填写有效的 Kindle 专属邮箱（@kindle.com 或 @free.kindle.com）');
    if (!Array.isArray(input.fileNames)) throw new Error('请选择需要发送的书籍');
    input.fileNames.forEach(fileName);
    if (input.directory !== undefined) fileName(input.directory);
    return this.books.send(input.email.trim(), [...new Set(input.fileNames)], input.directory);
  }
}

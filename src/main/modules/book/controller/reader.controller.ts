import type { ReadingPosition, SaveReaderMarks } from '../../../../interface/Reader';
import { IpcHandle } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { READER_MARK_COLORS } from '../../../../interface/Reader';
import { IPC_CHANNELS } from '../../../electron/ipc.constants';
import { validateReaderLocator } from '../dto/reader';
import { ReaderService } from '../services/reader.service';

function bookId(value: number) {
  if (!Number.isSafeInteger(value) || value < 1) throw new Error('书籍编号无效');
}

@Controller()
export class ReaderController {
  constructor(private readonly reader: ReaderService) {}

  @IpcHandle(IPC_CHANNELS.reader.OPEN_DOCUMENT)
  open(id: number) {
    bookId(id);
    return this.reader.openDocument(id);
  }

  @IpcHandle(IPC_CHANNELS.reader.SAVE_MARKS)
  saveMarks(input: SaveReaderMarks) {
    if (!input) throw new Error('标记不能为空');
    bookId(input.bookId);
    if (!/^[a-f0-9]{64}$/.test(input.bookHash) || !Array.isArray(input.marks))
      throw new Error('标记数据无效');
    for (const mark of input.marks) {
      if (
        !mark ||
        !['highlight', 'squiggly', 'underline'].includes(mark.style) ||
        !(READER_MARK_COLORS as readonly string[]).includes(mark.color)
      ) {
        throw new Error('标记样式无效');
      }
      validateReaderLocator(mark.locator);
    }
    return this.reader.saveMarks(input);
  }

  @IpcHandle(IPC_CHANNELS.reader.SAVE_POSITION)
  save(input: ReadingPosition) {
    if (!input) throw new Error('阅读位置不能为空');
    bookId(input.bookId);
    validateReaderLocator(input.locator);
    if (
      !Number.isFinite(input.fraction) ||
      input.fraction < 0 ||
      input.fraction > 1 ||
      typeof input.chapterTitle !== 'string' ||
      input.chapterTitle.length > 255
    ) {
      throw new Error('阅读进度无效');
    }
    return this.reader.savePosition(input);
  }
}

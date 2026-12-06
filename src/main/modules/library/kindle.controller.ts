import type { SendKindle } from '../../../interface/Kindle';
import { IpcHandle } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { isKindleEmail, kindleFilesError } from '../../../interface/Kindle';
import { IPC_CHANNELS } from '../../electron/ipc.constants';
import { KindleService } from './services/kindle.service';

@Controller()
export class KindleController {
  constructor(private readonly kindle: KindleService) {}

  @IpcHandle(IPC_CHANNELS.kindle.HISTORY)
  history(page: number) {
    if (!Number.isSafeInteger(page) || page < 1) throw new Error('页码无效');
    return this.kindle.history(page);
  }

  @IpcHandle(IPC_CHANNELS.kindle.STATUS)
  status() {
    return this.kindle.status();
  }

  @IpcHandle(IPC_CHANNELS.kindle.SEND)
  send(input: SendKindle) {
    if (!input || typeof input.email !== 'string' || !isKindleEmail(input.email.trim()))
      throw new Error('请填写有效的 Kindle 专属邮箱（@kindle.com 或 @free.kindle.com）');
    if (
      !Array.isArray(input.files) ||
      input.files.some(
        (file) =>
          !file ||
          typeof file.name !== 'string' ||
          !file.name ||
          file.name.length > 255 ||
          /[\r\n\0/\\]/.test(file.name) ||
          !(file.data instanceof Uint8Array),
      )
    ) {
      throw new Error('附件无效，请重新选择文件');
    }
    const error = kindleFilesError(
      input.files.map((file) => ({ name: file.name, size: file.data.byteLength })),
      this.kindle.status().maxTotalBytes,
    );
    if (error) throw new Error(error);
    return this.kindle.send({ email: input.email.trim(), files: input.files });
  }
}

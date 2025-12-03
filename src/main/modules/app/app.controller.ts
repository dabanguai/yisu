/**
 * 应用主控制器
 * 处理来自渲染进程的IPC消息
 */
import type { BrowserWindow } from 'electron';
import type { Observable } from 'rxjs';
import { IpcHandle, Window } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { Payload } from '@nestjs/microservices';
import { of } from 'rxjs';
import { IPC_CHANNELS } from '../../electron/ipc.constants';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Window() private readonly mainWin: BrowserWindow,
  ) {}

  /**
   * 处理消息通信
   * @param msg 从渲染进程接收的消息
   * @returns 包含时间戳的响应消息
   */
  @IpcHandle(IPC_CHANNELS.main.SEND_MSG)
  public handleSendMsg(@Payload() msg: string): Observable<string> {
    const { webContents } = this.mainWin;
    webContents.send(IPC_CHANNELS.main.REPLY_MSG, 'this is msg from webContents.send');

    return of(
      `The main process received your message: ${msg} at time: ${this.appService.getTime()}`,
    );
  }
}

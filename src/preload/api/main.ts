/**
 * 主进程API
 * 提供与主进程通信的方法
 */
import { ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../../main/electron/ipc.constants';

/**
 * 向主进程发送消息
 * @param msg 要发送的消息内容
 * @returns Promise<string> 主进程的响应
 */
export function sendMsg(msg: string): Promise<string> {
  return ipcRenderer.invoke(IPC_CHANNELS.main.SEND_MSG, msg);
}

/**
 * 监听主进程发送的回复消息
 * @param callback 接收到消息时的回调函数
 */
export function onReplyMsg(callback: (msg: string) => void): void {
  ipcRenderer.on(IPC_CHANNELS.main.REPLY_MSG, (e, msg: string) => {
    callback(msg);
  });
}

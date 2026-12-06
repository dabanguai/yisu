import type { KindleAPI } from '../../interface/Kindle';
import { ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../../main/electron/ipc.constants';

export const kindleApi: KindleAPI = {
  history: (page) => ipcRenderer.invoke(IPC_CHANNELS.kindle.HISTORY, page),
  status: () => ipcRenderer.invoke(IPC_CHANNELS.kindle.STATUS),
  send: (input) => ipcRenderer.invoke(IPC_CHANNELS.kindle.SEND, input),
};

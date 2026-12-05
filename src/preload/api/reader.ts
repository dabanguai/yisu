import type { ReaderAPI } from '../../interface/Reader';
import { ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../../main/electron/ipc.constants';

export const readerApi: ReaderAPI = {
  openDocument: (id) => ipcRenderer.invoke(IPC_CHANNELS.reader.OPEN_DOCUMENT, id),
  savePosition: (input) => ipcRenderer.invoke(IPC_CHANNELS.reader.SAVE_POSITION, input),
  saveMarks: (input) => ipcRenderer.invoke(IPC_CHANNELS.reader.SAVE_MARKS, input),
};

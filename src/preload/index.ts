import type { ElectronAPI } from './types/electron';
/**
 * Electron预加载脚本
 * 使用contextBridge安全地向渲染进程暴露API
 */
import { contextBridge } from 'electron';
import * as bookApi from './api/book';
import * as chapterApi from './api/chapter';
import * as mainApi from './api/main';

// 向渲染进程暴露API
export const electronAPI: ElectronAPI = {
  main: {
    sendMsg: mainApi.sendMsg,
    onReplyMsg: mainApi.onReplyMsg,
  },
  book: {
    listBookDisplay: bookApi.listBookDisplay,
    listBookCategory: bookApi.listBookCategory,
    addBook: bookApi.addBook,
    openFileDialog: bookApi.openFileDialog,
    getBooKPath: bookApi.getBooKPath,
  },
  chapter: {
    getBookChapters: chapterApi.getBookChapters,
    loadChapterContent: chapterApi.loadChapterContent,
  },
};

contextBridge.exposeInMainWorld('electron', electronAPI);

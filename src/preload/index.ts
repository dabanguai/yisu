import type { ElectronAPI } from './types/electron';
/**
 * Electron预加载脚本
 * 使用contextBridge安全地向渲染进程暴露API
 */
import { contextBridge } from 'electron';
import * as bookApi from './api/book';
import * as chapterApi from './api/chapter';
import { kindleApi } from './api/kindle';
import { libraryApi } from './api/library';
import * as mainApi from './api/main';
import { readerApi } from './api/reader';

// 向渲染进程暴露API
export const electronAPI: ElectronAPI = {
  kindle: kindleApi,
  reader: readerApi,
  library: libraryApi,
  main: {
    sendMsg: mainApi.sendMsg,
    onReplyMsg: mainApi.onReplyMsg,
  },
  book: {
    listShelves: bookApi.listShelves,
    saveShelf: bookApi.saveShelf,
    deleteShelf: bookApi.deleteShelf,
    saveCategory: bookApi.saveCategory,
    deleteCategory: bookApi.deleteCategory,
    placeBook: bookApi.placeBook,
    listBookDisplay: bookApi.listBookDisplay,
    listBookCategory: bookApi.listBookCategory,
    addBook: bookApi.addBook,
    deleteBook: bookApi.deleteBook,
    openFileDialog: bookApi.openFileDialog,
    getBooKPath: bookApi.getBooKPath,
  },
  chapter: {
    getBookChapters: chapterApi.getBookChapters,
    loadChapterContent: chapterApi.loadChapterContent,
  },
};

contextBridge.exposeInMainWorld('electron', electronAPI);

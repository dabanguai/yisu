import type { LibraryAPI } from '../../interface/Library';
import { ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../../main/electron/ipc.constants';

const channels = IPC_CHANNELS.library;
export const libraryApi: LibraryAPI = {
  startWebResourceSearch: (keywords) =>
    ipcRenderer.invoke(channels.START_WEB_RESOURCE_SEARCH, keywords),
  getWebResourceSearch: () => ipcRenderer.invoke(channels.GET_WEB_RESOURCE_SEARCH),
  controlWebResourceSearch: (action) =>
    ipcRenderer.invoke(channels.CONTROL_WEB_RESOURCE_SEARCH, action),
  openWebResource: (url) => ipcRenderer.invoke(channels.OPEN_WEB_RESOURCE, url),
  getBookStorage: () => ipcRenderer.invoke(channels.GET_BOOK_STORAGE),
  chooseBookStorage: () => ipcRenderer.invoke(channels.CHOOSE_BOOK_STORAGE),
  resetBookStorage: () => ipcRenderer.invoke(channels.RESET_BOOK_STORAGE),
  searchResources: (query) => ipcRenderer.invoke(channels.SEARCH_RESOURCES, query),
  downloadResource: (key) => ipcRenderer.invoke(channels.DOWNLOAD_RESOURCE, key),
  revealResource: (key) => ipcRenderer.invoke(channels.REVEAL_RESOURCE, key),
  prepareResourceImport: (key) => ipcRenderer.invoke(channels.PREPARE_RESOURCE_IMPORT, key),
  listInspirations: (query) => ipcRenderer.invoke(channels.LIST_INSPIRATIONS, query),
  getInspiration: (id) => ipcRenderer.invoke(channels.GET_INSPIRATION, id),
  saveInspiration: (input) => ipcRenderer.invoke(channels.SAVE_INSPIRATION, input),
  deleteInspiration: (id) => ipcRenderer.invoke(channels.DELETE_INSPIRATION, id),
  aiStatus: () => ipcRenderer.invoke(channels.AI_STATUS),
  generate: (input) => ipcRenderer.invoke(channels.GENERATE, input),
};

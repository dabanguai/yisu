import type { LibraryAPI } from '../../interface/Library';
import { ipcRenderer } from 'electron';
import { IPC_CHANNELS } from '../../main/electron/ipc.constants';

const channels = IPC_CHANNELS.library;
export const libraryApi: LibraryAPI = {
  openZLibrary: (input) => ipcRenderer.invoke(channels.OPEN_ZLIBRARY, input),
  listBookRecommendations: () => ipcRenderer.invoke(channels.LIST_BOOK_RECOMMENDATIONS),
  getRecommendedBooks: (input) => ipcRenderer.invoke(channels.GET_RECOMMENDED_BOOKS, input),
  listPendingBooks: () => ipcRenderer.invoke(channels.LIST_PENDING_BOOKS),
  addPendingBooks: (books) => ipcRenderer.invoke(channels.ADD_PENDING_BOOKS, books),
  removePendingBook: (id) => ipcRenderer.invoke(channels.REMOVE_PENDING_BOOK, id),
  listLocalBooks: (directory) => ipcRenderer.invoke(channels.LIST_LOCAL_BOOKS, directory),
  prepareLocalBookImport: (fileName, directory) =>
    ipcRenderer.invoke(channels.PREPARE_LOCAL_BOOK_IMPORT, fileName, directory),
  sendLocalBooks: (input) => ipcRenderer.invoke(channels.SEND_LOCAL_BOOKS, input),
  startWebResourceSearch: (keywords) =>
    ipcRenderer.invoke(channels.START_WEB_RESOURCE_SEARCH, keywords),
  getWebResourceSearch: () => ipcRenderer.invoke(channels.GET_WEB_RESOURCE_SEARCH),
  controlWebResourceSearch: (action) =>
    ipcRenderer.invoke(channels.CONTROL_WEB_RESOURCE_SEARCH, action),
  openWebResource: (url) => ipcRenderer.invoke(channels.OPEN_WEB_RESOURCE, url),
  getBookStorage: () => ipcRenderer.invoke(channels.GET_BOOK_STORAGE),
  chooseBookStorage: (previousDirectory) =>
    ipcRenderer.invoke(channels.CHOOSE_BOOK_STORAGE, previousDirectory),
  setDefaultBookStorage: (directory) =>
    ipcRenderer.invoke(channels.SET_DEFAULT_BOOK_STORAGE, directory),
  arrangeBookStorage: (directories) =>
    ipcRenderer.invoke(channels.ARRANGE_BOOK_STORAGE, directories),
  resetBookStorage: () => ipcRenderer.invoke(channels.RESET_BOOK_STORAGE),
  searchResources: (query) => ipcRenderer.invoke(channels.SEARCH_RESOURCES, query),
  downloadResource: (key) => ipcRenderer.invoke(channels.DOWNLOAD_RESOURCE, key),
  revealResource: (key) => ipcRenderer.invoke(channels.REVEAL_RESOURCE, key),
  prepareResourceImport: (key) => ipcRenderer.invoke(channels.PREPARE_RESOURCE_IMPORT, key),
  listInspirations: (query) => ipcRenderer.invoke(channels.LIST_INSPIRATIONS, query),
  getInspiration: (id) => ipcRenderer.invoke(channels.GET_INSPIRATION, id),
  saveInspiration: (input) => ipcRenderer.invoke(channels.SAVE_INSPIRATION, input),
  deleteInspiration: (id) => ipcRenderer.invoke(channels.DELETE_INSPIRATION, id),
  listInspirationConversations: (page) =>
    ipcRenderer.invoke(channels.LIST_INSPIRATION_CONVERSATIONS, page),
  getInspirationConversation: (id) => ipcRenderer.invoke(channels.GET_INSPIRATION_CONVERSATION, id),
  chatInspiration: (input) => ipcRenderer.invoke(channels.CHAT_INSPIRATION, input),
  saveInspirationReply: (input) => ipcRenderer.invoke(channels.SAVE_INSPIRATION_REPLY, input),
  aiStatus: () => ipcRenderer.invoke(channels.AI_STATUS),
  generate: (input) => ipcRenderer.invoke(channels.GENERATE, input),
};

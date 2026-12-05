/**
 * IPC通信通道常量定义
 * 集中管理所有IPC通道名称，避免硬编码
 */
export const IPC_CHANNELS = {
  kindle: {
    STATUS: 'kindle:status',
    SEND: 'kindle:send',
  },
  reader: {
    OPEN_DOCUMENT: 'reader:open-document',
    SAVE_POSITION: 'reader:save-position',
    SAVE_MARKS: 'reader:save-marks',
  },
  library: {
    START_WEB_RESOURCE_SEARCH: 'library:start-web-resource-search',
    GET_WEB_RESOURCE_SEARCH: 'library:get-web-resource-search',
    CONTROL_WEB_RESOURCE_SEARCH: 'library:control-web-resource-search',
    OPEN_WEB_RESOURCE: 'library:open-web-resource',
    GET_BOOK_STORAGE: 'library:get-book-storage',
    CHOOSE_BOOK_STORAGE: 'library:choose-book-storage',
    RESET_BOOK_STORAGE: 'library:reset-book-storage',
    SEARCH_RESOURCES: 'library:search-resources',
    DOWNLOAD_RESOURCE: 'library:download-resource',
    REVEAL_RESOURCE: 'library:reveal-resource',
    PREPARE_RESOURCE_IMPORT: 'library:prepare-resource-import',
    LIST_INSPIRATIONS: 'library:list-inspirations',
    GET_INSPIRATION: 'library:get-inspiration',
    SAVE_INSPIRATION: 'library:save-inspiration',
    DELETE_INSPIRATION: 'library:delete-inspiration',
    AI_STATUS: 'library:ai-status',
    GENERATE: 'library:generate',
  },
  main: {
    SEND_MSG: 'msg',
    REPLY_MSG: 'reply-msg',
  },
  book: {
    LIST_SHELVES: 'book:list-shelves',
    SAVE_SHELF: 'book:save-shelf',
    DELETE_SHELF: 'book:delete-shelf',
    SAVE_CATEGORY: 'book:save-category',
    DELETE_CATEGORY: 'book:delete-category',
    PLACE_BOOK: 'book:place-book',
    LIST_BOOK_DISPLAY: 'list-book-display',
    LIST_BOOK_CATEGORY: 'list-book-category',
    ADD_BOOK: 'add-book',
    DELETE_BOOK: 'book:delete-book',
    OPEN_FILE_DIALOG: 'open-file-dialog',
    GET_BOOK_PATH: 'get-book-path',
  },
  chapter: {
    GET_BOOK_CHAPTERS: 'get-book-chapters',
    LOAD_CHAPTER_CONTENT: 'load-chapter-content',
  },
} as const;

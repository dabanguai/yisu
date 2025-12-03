/**
 * IPC通信通道常量定义
 * 集中管理所有IPC通道名称，避免硬编码
 */
export const IPC_CHANNELS = {
  main: {
    SEND_MSG: 'msg',
    REPLY_MSG: 'reply-msg',
  },
  book: {
    LIST_BOOK_DISPLAY: 'list-book-display',
    LIST_BOOK_CATEGORY: 'list-book-category',
    ADD_BOOK: 'add-book',
    OPEN_FILE_DIALOG: 'open-file-dialog',
    GET_BOOK_PATH: 'get-book-path',
  },
  chapter: {
    GET_BOOK_CHAPTERS: 'get-book-chapters',
    LOAD_CHAPTER_CONTENT: 'load-chapter-content',
  },
} as const;

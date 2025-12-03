import type { BookDisplayVo, BookVo } from '../../api/Vo/book';
import type { CategoryNode } from '../../interface/Book';
import type { ChapterEntity } from '../../main/modules/book/entities/book.entity';

/**
 * 预加载脚本的TypeScript类型定义
 */
interface ElectronAPI {
  main: {
    /**
     * 向主进程发送消息
     * @param msg 要发送的消息内容
     * @returns Promise<string> 主进程的响应
     */
    sendMsg: (msg: string) => Promise<string>;

    /**
     * 监听主进程发送的回复消息
     * @param callback 接收到消息时的回调函数
     */
    onReplyMsg: (callback: (msg: string) => void) => void;
  };

  book: {
    /**
     * 获取所有书籍信息
     * @returns Promise<Book[]> 书籍信息列表
     */
    listBookDisplay: () => Promise<BookDisplayVo[]>;

    /**
     * 获取所有书籍分类
     * @returns Promise<BookCategory[]> 书籍分类列表
     */
    listBookCategory: () => Promise<CategoryNode[]>;

    /**
     * 添加书籍
     * @param bookDto 书籍信息
     * @returns Promise<Book> 新添加的书籍信息
     */
    addBook: (bookDto: any) => Promise<BookDisplayVo>;

    /**
     * 打开文件对话框
     * @returns Promise<string> 用户选择的文件路径
     */
    openFileDialog: () => Promise<BookVo>;

    /**
     * 获取书籍路径
     */
    getBooKPath: (bookId: number) => Promise<string>;
  };

  chapter: {
    /**
     * 获取书籍的所有章节
     */
    getBookChapters: (bookId: number) => Promise<ChapterEntity[]>;

    /**
     * 加载章节内容
     */
    loadChapterContent: (chapterId: string, bookPath: string) => Promise<string>;
  };
}

declare global {
  interface Window {
    electron: ElectronAPI;
  }
}

import type {
  ChatInspiration,
  GenerateInspiration,
  InspirationQuery,
  ResourceDownload,
  ResourceKey,
  ResourceSearch,
  SaveInspiration,
  SaveInspirationReply,
  WebResourceAction,
  ZLibraryOpen,
} from '../../../interface/Library';
import { IpcHandle } from '@doubleshot/nest-electron';
import { Controller } from '@nestjs/common';
import { IPC_CHANNELS } from '../../electron/ipc.constants';
import { validateReaderLocator } from '../book/dto/reader';
import { InspirationAiService } from './services/inspiration-ai.service';
import { InspirationConversationService } from './services/inspiration-conversation.service';
import { InspirationService } from './services/inspiration.service';
import { ResourceService } from './services/resource.service';
import { WebResourceService } from './services/web-resource.service';
import { ZLibraryService } from './services/zlibrary.service';

function positiveId(value: unknown): asserts value is number {
  if (!Number.isSafeInteger(value) || (value as number) < 1) throw new Error('编号必须为正整数');
}

function text(value: unknown, max: number, required = false): string {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new Error(`文本不能为空且不得超过 ${max} 字`);
  }
  return value.trim();
}

function resourceKey(input: ResourceKey) {
  if (!input || !['wikisource', 'gutenberg'].includes(input.source))
    throw new Error('请选择有效的资源来源');
  input.id = text(input.id, 255, true);
  if (input.source === 'gutenberg' && !/^[1-9]\d{0,8}$/.test(input.id))
    throw new Error('资源编号无效');
  return input;
}

@Controller()
export class LibraryController {
  constructor(
    private readonly resources: ResourceService,
    private readonly inspirations: InspirationService,
    private readonly ai: InspirationAiService,
    private readonly webResources: WebResourceService,
    private readonly zlibrary: ZLibraryService,
    private readonly conversations: InspirationConversationService,
  ) {}

  @IpcHandle(IPC_CHANNELS.library.OPEN_ZLIBRARY)
  openZLibrary(input: ZLibraryOpen) {
    if (!input) throw new Error('请输入书名或图书链接');
    const keyword = text(input.keyword, 100);
    if (
      input.pendingBookId !== undefined &&
      (typeof input.pendingBookId !== 'string' || !/^\d{1,32}$/.test(input.pendingBookId))
    ) {
      throw new Error('待收集书目编号无效');
    }
    let url: string | undefined;
    if (input.url) {
      const target = new URL(text(input.url, 4096, true));
      if (
        target.protocol !== 'https:' ||
        target.hostname !== 'z-library.biz' ||
        target.port ||
        target.username ||
        target.password ||
        !target.pathname.startsWith('/book/')
      ) {
        throw new Error('请填写 z-library.biz 的 HTTPS 图书详情链接');
      }
      url = target.href;
    }
    return this.zlibrary.open({ keyword, url, pendingBookId: input.pendingBookId });
  }

  @IpcHandle(IPC_CHANNELS.library.START_WEB_RESOURCE_SEARCH)
  startWebResourceSearch(keywords: string[]) {
    if (!Array.isArray(keywords) || !keywords.length || keywords.length > 250)
      throw new Error('每次请输入 1～250 本书');
    return this.webResources.start(keywords.map((keyword) => text(keyword, 100, true)));
  }

  @IpcHandle(IPC_CHANNELS.library.GET_WEB_RESOURCE_SEARCH)
  getWebResourceSearch() {
    return this.webResources.current();
  }

  @IpcHandle(IPC_CHANNELS.library.CONTROL_WEB_RESOURCE_SEARCH)
  controlWebResourceSearch(action: WebResourceAction) {
    if (!['show', 'continue', 'cancel'].includes(action)) throw new Error('检索操作无效');
    return this.webResources.control(action);
  }

  @IpcHandle(IPC_CHANNELS.library.OPEN_WEB_RESOURCE)
  openWebResource(url: string) {
    return this.webResources.open(text(url, 4096, true));
  }

  @IpcHandle(IPC_CHANNELS.library.GET_BOOK_STORAGE)
  getBookStorage() {
    return this.resources.getBookStorage();
  }

  @IpcHandle(IPC_CHANNELS.library.CHOOSE_BOOK_STORAGE)
  chooseBookStorage(previousDirectory?: string) {
    return this.resources.chooseBookStorage(
      previousDirectory === undefined ? undefined : text(previousDirectory, 4096, true),
    );
  }

  @IpcHandle(IPC_CHANNELS.library.SET_DEFAULT_BOOK_STORAGE)
  setDefaultBookStorage(directory: string) {
    return this.resources.setDefaultBookStorage(text(directory, 4096, true));
  }

  @IpcHandle(IPC_CHANNELS.library.RESET_BOOK_STORAGE)
  resetBookStorage() {
    return this.resources.resetBookStorage();
  }

  @IpcHandle(IPC_CHANNELS.library.ARRANGE_BOOK_STORAGE)
  arrangeBookStorage(directories: string[]) {
    if (!Array.isArray(directories) || !directories.length)
      throw new Error('至少保留一个书籍保存路径');
    const values = directories.map((directory) => text(directory, 4096, true));
    if (new Set(values).size !== values.length) throw new Error('书籍保存路径不能重复');
    return this.resources.arrangeBookStorage(values);
  }

  @IpcHandle(IPC_CHANNELS.library.SEARCH_RESOURCES)
  search(input: ResourceSearch) {
    if (!input || !['wikisource', 'gutenberg'].includes(input.source))
      throw new Error('请选择有效的资源来源');
    positiveId(input.page);
    return this.resources.search({ ...input, keyword: text(input.keyword, 100, true) });
  }

  @IpcHandle(IPC_CHANNELS.library.DOWNLOAD_RESOURCE)
  download(input: ResourceDownload) {
    resourceKey(input);
    if (
      input.pendingBookId !== undefined &&
      (typeof input.pendingBookId !== 'string' || !/^\d{1,32}$/.test(input.pendingBookId))
    ) {
      throw new Error('待收集书目编号无效');
    }
    return this.resources.download(input);
  }

  @IpcHandle(IPC_CHANNELS.library.REVEAL_RESOURCE)
  reveal(input: ResourceKey) {
    return this.resources.reveal(resourceKey(input));
  }

  @IpcHandle(IPC_CHANNELS.library.PREPARE_RESOURCE_IMPORT)
  prepareImport(input: ResourceKey) {
    return this.resources.prepareImport(resourceKey(input));
  }

  @IpcHandle(IPC_CHANNELS.library.LIST_INSPIRATIONS)
  list(input: InspirationQuery) {
    if (!input) throw new Error('查询条件不能为空');
    positiveId(input.page);
    if (input.bookId !== undefined) positiveId(input.bookId);
    if (input.kind !== undefined && !['excerpt', 'idea'].includes(input.kind))
      throw new Error('内容类型无效');
    return this.inspirations.list({ ...input, keyword: text(input.keyword, 100) });
  }

  @IpcHandle(IPC_CHANNELS.library.SAVE_INSPIRATION)
  save(input: SaveInspiration) {
    if (!input || !['excerpt', 'idea'].includes(input.kind)) throw new Error('内容类型无效');
    if (input.id !== undefined) positiveId(input.id);
    if (input.bookId !== undefined && input.bookId !== null) positiveId(input.bookId);
    if (input.kind === 'excerpt' && !input.id) {
      if (input.bookId === undefined || input.bookId === null)
        throw new Error('请选择摘录所属书籍');
      positiveId(input.chapterId);
      if (input.locator) {
        validateReaderLocator(input.locator);
        if (input.locator.chapterId !== input.chapterId) throw new Error('摘录位置与章节不一致');
      }
    }
    if (input.sourceEntryIds !== undefined) {
      if (
        !Array.isArray(input.sourceEntryIds) ||
        input.sourceEntryIds.length > 30 ||
        input.kind !== 'idea'
      ) {
        throw new Error('关联灵感无效');
      }
      input.sourceEntryIds.forEach(positiveId);
    }
    return this.inspirations.save({
      ...input,

      title: text(input.title, 255, input.kind === 'idea'),
      content: text(input.content, 10000, true),

      note: text(input.note, 10000),
    });
  }

  @IpcHandle(IPC_CHANNELS.library.GET_INSPIRATION)
  get(id: number) {
    positiveId(id);
    return this.inspirations.get(id);
  }

  @IpcHandle(IPC_CHANNELS.library.DELETE_INSPIRATION)
  remove(id: number) {
    positiveId(id);
    return this.inspirations.remove(id);
  }

  @IpcHandle(IPC_CHANNELS.library.LIST_INSPIRATION_CONVERSATIONS)
  listConversations(page: number) {
    positiveId(page);
    return this.conversations.list(page);
  }

  @IpcHandle(IPC_CHANNELS.library.GET_INSPIRATION_CONVERSATION)
  getConversation(id: number) {
    positiveId(id);
    return this.conversations.get(id);
  }

  @IpcHandle(IPC_CHANNELS.library.CHAT_INSPIRATION)
  chat(input: ChatInspiration) {
    if (!input || !Array.isArray(input.entryIds) || input.entryIds.length > 30)
      throw new Error('每轮最多选择 30 条素材');
    if (input.conversationId !== undefined) positiveId(input.conversationId);
    input.entryIds.forEach(positiveId);
    return this.conversations.chat({
      ...input,
      content: text(input.content, 10000, true),
      entryIds: [...new Set(input.entryIds)],
    });
  }

  @IpcHandle(IPC_CHANNELS.library.SAVE_INSPIRATION_REPLY)
  saveReply(input: SaveInspirationReply) {
    if (!input) throw new Error('请选择要保存的回复');
    positiveId(input.conversationId);
    if (!Number.isSafeInteger(input.messageIndex) || input.messageIndex < 0)
      throw new Error('回复位置无效');
    return this.conversations.saveReply({ ...input, title: text(input.title, 255, true) });
  }

  @IpcHandle(IPC_CHANNELS.library.AI_STATUS)
  status() {
    return this.ai.status();
  }

  @IpcHandle(IPC_CHANNELS.library.GENERATE)
  generate(input: GenerateInspiration) {
    if (
      !input ||
      !['writing', 'reading', 'books'].includes(input.kind) ||
      !Array.isArray(input.entryIds) ||
      !input.entryIds.length ||
      input.entryIds.length > 30
    ) {
      throw new Error('请选择生成类型和 1～30 条灵感');
    }
    input.entryIds.forEach(positiveId);
    return this.conversations.generate({ ...input, entryIds: [...new Set(input.entryIds)] });
  }
}

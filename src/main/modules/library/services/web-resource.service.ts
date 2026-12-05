import type { Session } from 'electron';
import type {
  WebResourceAction,
  WebResourceBookSearch,
  WebResourceSearchState,
} from '../../../../interface/Library';
import type { WebResourcePage } from './web-resource-page';
import { randomUUID } from 'node:crypto';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { BrowserWindow, session, shell } from 'electron';
import { RESOURCE_PAGE_SCRIPT } from './web-resource-page';
import {
  extractWebResource,
  inspectShare,
  matchesBook,
  publicWebUrl,
  resourcePageUrl,
  searchResultUrl,
} from './web-resource-parser';

interface SearchJob {
  state: WebResourceSearchState;
  browser: BrowserWindow;
  resume?: () => void;
  stopWaiting?: (error: Error) => void;
}

@Injectable()
export class WebResourceService implements OnModuleDestroy {
  private active?: SearchJob;
  private browserSession?: Session;

  start(keywords: string[]): WebResourceSearchState {
    this.cancel();
    const state: WebResourceSearchState = {
      id: randomUUID(),
      books: keywords.map((keyword) => {
        const searchQuery = `${keyword} epub 网盘`;
        return {
          keyword,
          searchQuery,
          searchUrl: `https://cn.bing.com/search?q=${encodeURIComponent(searchQuery)}`,
          status: 'queued',
          message: '等待检索',
          visited: 0,
          total: 0,
          items: [],
        };
      }),
      activeBookIndex: 0,
      status: 'running',
      message: '正在搜索书籍相关网页…',
    };
    const job: SearchJob = { state, browser: this.createBrowser() };
    this.active = job;
    job.browser.on('closed', () => {
      if (['running', 'waiting'].includes(job.state.status)) this.cancel(job);
    });
    void this.run(job);
    return structuredClone(state);
  }

  current(): WebResourceSearchState | null {
    return this.active ? structuredClone(this.active.state) : null;
  }

  control(action: WebResourceAction): WebResourceSearchState | null {
    const job = this.active;
    if (!job) return null;
    if (action === 'cancel') this.cancel(job);
    if (action === 'show' && !job.browser.isDestroyed()) {
      job.browser.show();
      job.browser.focus();
    }
    if (action === 'continue' && job.resume) {
      job.state.status = 'running';
      job.state.message = '正在读取当前网页…';
      const book = job.state.books[job.state.activeBookIndex];
      book.status = 'running';
      book.message = job.state.message;
      job.resume();
    }
    return this.current();
  }

  async open(url: string) {
    const state = this.active?.state;
    if (
      !state ||
      !state.books.some(
        (book) =>
          url === book.searchUrl ||
          book.items.some(
            (item) => item.sourceUrl === url || item.shares.some((share) => share.url === url),
          ),
      )
    ) {
      throw new Error('链接不属于当前检索结果，请重新搜索');
    }
    await shell.openExternal(url);
  }

  onModuleDestroy() {
    this.cancel();
  }

  private cancel(job = this.active) {
    if (!job) return;
    if (['running', 'waiting'].includes(job.state.status)) {
      job.state.status = 'cancelled';
      job.state.message = '检索已停止，已找到的结果仍可打开';
      for (const book of job.state.books) {
        if (['queued', 'running', 'waiting'].includes(book.status)) {
          book.status = 'cancelled';
          book.message = '检索已停止';
        }
      }
    }
    job.stopWaiting?.(new Error('检索已停止'));
    if (!job.browser.isDestroyed()) job.browser.destroy();
  }

  private createBrowser() {
    if (!this.browserSession) {
      this.browserSession = session.fromPartition('persist:yisu-web-resources');
      this.browserSession.setPermissionRequestHandler((_contents, _permission, callback) =>
        callback(false),
      );
      this.browserSession.setPermissionCheckHandler(() => false);
      this.browserSession.on('will-download', (event) => event.preventDefault());
      this.browserSession.webRequest.onBeforeRequest((details, callback) => {
        const allowed = /^https?:/i.test(details.url)
          ? Boolean(publicWebUrl(details.url))
          : /^(?:data|blob):/i.test(details.url);
        callback({ cancel: !allowed });
      });
    }
    const browser = new BrowserWindow({
      width: 1100,
      height: 800,
      show: false,
      autoHideMenuBar: true,

      title: 'Yisu 网页检索',
      webPreferences: {
        session: this.browserSession,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,

        backgroundThrottling: false,
      },
    });
    browser.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const guardNavigation = (event: Electron.Event, url: string) => {
      if (!publicWebUrl(url)) event.preventDefault();
    };
    browser.webContents.on('will-navigate', guardNavigation);
    browser.webContents.on('will-redirect', guardNavigation);
    return browser;
  }

  private async navigate(job: SearchJob, url: string) {
    if (!publicWebUrl(url)) throw new Error('网页地址无效');
    const contents = job.browser.webContents;
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout>;
      let ready: () => void;
      let closed: () => void;
      let navigated: (_event: Electron.Event, _url: string, statusCode: number) => void;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        contents.removeListener('dom-ready', ready);
        contents.removeListener('did-navigate', navigated);
        job.browser.removeListener('closed', closed);
        if (error) reject(error);
        else resolve();
      };
      navigated = (_event: Electron.Event, _url: string, statusCode: number) => {
        if (statusCode >= 400) finish(new Error('网页无法访问'));
      };
      ready = () => finish();
      closed = () => finish(new Error('检索窗口已关闭'));
      timer = setTimeout(() => {
        finish(new Error('网页连接超时，可打开来源页手动查看'));
        if (!contents.isDestroyed()) contents.stop();
      }, 15000);
      contents.once('dom-ready', ready);
      contents.on('did-navigate', navigated);
      job.browser.once('closed', closed);
      void job.browser
        .loadURL(url)
        .catch(() => finish(new Error('网页无法访问，可打开来源页手动查看')));
    });
  }

  private async readPage(job: SearchJob): Promise<WebResourcePage> {
    return job.browser.webContents.executeJavaScriptInIsolatedWorld(1, [
      {
        code: RESOURCE_PAGE_SCRIPT,
      },
    ]);
  }

  private async waitForUser(job: SearchJob, message: string): Promise<void> {
    job.state.status = 'waiting';
    job.state.message = message;
    const book = job.state.books[job.state.activeBookIndex];
    book.status = 'waiting';
    book.message = message;
    job.browser.show();
    job.browser.focus();
    try {
      await new Promise<void>((resolve, reject) => {
        job.resume = resolve;
        job.stopWaiting = reject;
      });
    } finally {
      job.resume = undefined;
      job.stopWaiting = undefined;
    }
  }

  private async availableSearchPage(job: SearchJob): Promise<WebResourcePage> {
    let page = await this.readPage(job);
    while (page.requiresInteraction) {
      await this.waitForUser(job, '搜索页需要验证。请在检索窗口完成操作，再点击“继续检索”。');
      page = await this.readPage(job);
    }
    return page;
  }

  private async run(job: SearchJob) {
    const { state } = job;
    for (const [index, book] of state.books.entries()) {
      if (job.browser.isDestroyed()) return;
      state.activeBookIndex = index;
      book.status = 'running';
      book.message = '正在搜索书籍相关网页…';
      state.message = `正在检索第 ${index + 1}/${state.books.length} 本：${book.keyword}`;
      try {
        await this.searchBook(job, book);
      } catch (error) {
        if (job.browser.isDestroyed()) return;
        book.status = 'failed';
        book.message = error.message || '网页检索失败，请重试';
      }
    }
    if (job.browser.isDestroyed()) return;
    const failed = state.books.filter((book) => book.status === 'failed').length;
    state.status = failed === state.books.length ? 'failed' : 'completed';
    state.message = `已检索 ${state.books.length} 本书${failed ? `，${failed} 本检索失败` : ''}`;
    job.browser.hide();
  }

  private async searchBook(job: SearchJob, book: WebResourceBookSearch) {
    await this.navigate(job, book.searchUrl);
    let searchPage = await this.availableSearchPage(job);
    while (!searchPage.searchResults.length && !searchPage.emptySearch) {
      await this.waitForUser(
        job,
        '暂未读到搜索结果。请在检索窗口完成搜索页加载或验证，再点击“继续检索”。',
      );
      searchPage = await this.availableSearchPage(job);
    }
    const seen = new Set<string>();
    const candidates = searchPage.searchResults
      .flatMap((result) => {
        const resolved = searchResultUrl(result.url);
        const url = resolved && resourcePageUrl(resolved);
        if (
          !url ||
          seen.has(url) ||
          !matchesBook(book.keyword, `${result.text}\n${result.context}`) ||
          !/\b(?:epub|pdf|mobi|azw3|txt)\b|电子书|电子版/i.test(`${result.text}\n${result.context}`)
        ) {
          return [];
        }
        seen.add(url);
        return [{ ...result, url }];
      })
      .slice(0, 6);
    book.total = candidates.length;
    for (const candidate of candidates) {
      if (job.browser.isDestroyed()) return;
      book.message = `正在读取来源页（${book.visited + 1}/${book.total}）：${candidate.text}`;
      try {
        await this.navigate(job, candidate.url);
        const item = extractWebResource(await this.readPage(job), book.keyword);
        if (item && !book.items.some((previous) => previous.sourceUrl === item.sourceUrl)) {
          // 分享页检查通过后才加入结果，避免展示失效、验证或尚未确认的链接。
          const accessible = [];
          for (const share of item.shares) {
            if (job.browser.isDestroyed()) return;
            book.message = `正在检查${share.provider}分享页：${item.title}`;
            try {
              await this.navigate(job, share.url);
              const inspection = inspectShare(await this.readPage(job));
              if (inspection.status === 'accessible') accessible.push({ ...share, ...inspection });
            } catch {
              if (job.browser.isDestroyed()) return;
            }
          }
          if (accessible.length) book.items.push({ ...item, shares: accessible });
        }
      } catch {
        if (job.browser.isDestroyed()) return;
      }
      book.visited++;
    }
    if (job.browser.isDestroyed()) return;
    book.status = 'completed';
    const count = book.items.reduce((total, item) => total + item.shares.length, 0);
    book.message = count
      ? `找到 ${count} 个可打开的网盘链接，请选择并确认文件内容`
      : '未找到可直接打开的资源，可调整书名或切换来源后搜索';
  }
}

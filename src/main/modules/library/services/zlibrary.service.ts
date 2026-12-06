import type { DownloadItem, Session, WebContents } from 'electron';
import type { ZLibraryOpen } from '../../../../interface/Library';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { BrowserWindow, dialog, session } from 'electron';
import { ResourceService } from './resource.service';
import { publicWebUrl } from './web-resource-parser';
import { ZLIBRARY_PAGE_SCRIPT } from './zlibrary-page';

@Injectable()
export class ZLibraryService implements OnModuleDestroy {
  private browserSession?: Session;
  private readonly contexts = new Map<
    number,
    { window: BrowserWindow; directory: string; input: ZLibraryOpen }
  >();

  constructor(private readonly resources: ResourceService) {}

  async open(input: ZLibraryOpen) {
    const { directory } = await this.resources.getBookStorage();
    await fs.mkdir(directory, { recursive: true });
    if (!this.browserSession) {
      this.browserSession = session.fromPartition('persist:yisu-zlibrary');
      this.browserSession.setPermissionRequestHandler((_contents, _permission, callback) =>
        callback(false),
      );
      this.browserSession.setPermissionCheckHandler(() => false);
      this.browserSession.on('will-download', this.onDownload);
    }
    const browser = new BrowserWindow({
      width: 1100,
      height: 800,
      title: input.keyword ? `Z-Library · ${input.keyword}` : 'Z-Library',

      autoHideMenuBar: true,
      webPreferences: {
        session: this.browserSession,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
      },
    });
    const id = browser.webContents.id;
    this.contexts.set(id, { window: browser, directory, input });
    browser.on('closed', () => this.contexts.delete(id));
    browser.webContents.setWindowOpenHandler(({ url }) => {
      if (publicWebUrl(url)) {
        void browser.loadURL(url).catch(() => {
          if (!browser.isDestroyed()) browser.setTitle('Z-Library · 链接打开失败，请在窗口中重试');
        });
      }
      return { action: 'deny' };
    });
    browser.webContents.on('will-navigate', (event, url) => {
      if (!publicWebUrl(url)) event.preventDefault();
    });
    let submitted = Boolean(input.url) || !input.keyword;
    let downloadStarted = false;
    browser.webContents.on('did-finish-load', async () => {
      if (!input.keyword || downloadStarted) return;
      try {
        const action = await browser.webContents.executeJavaScriptInIsolatedWorld(1, [
          {
            code: `const keyword = ${JSON.stringify(input.keyword)}; const submitted = ${submitted}; ${ZLIBRARY_PAGE_SCRIPT}`,
          },
        ]);
        if (browser.isDestroyed()) return;
        if (action.kind === 'search') {
          submitted = true;
          await browser.webContents.executeJavaScriptInIsolatedWorld(1, [
            {
              code: `(() => {
          const field = document.querySelector('input[name="q"]');
          field.value = ${JSON.stringify(input.keyword)};
          field.dispatchEvent(new Event('input', { bubbles: true }));
          field.form.requestSubmit();
        })()`,
            },
          ]);
        } else if (publicWebUrl(action.url)) {
          if (action.kind === 'download') {
            downloadStarted = true;
            // 中转链接可能返回登录或额度提示页，保留网站按钮事件和正常页面导航。
            await browser.webContents.executeJavaScriptInIsolatedWorld(
              1,
              [
                {
                  code: `(() => {
          const url = ${JSON.stringify(action.url)};
          const button = [...document.querySelectorAll('a[href], button[data-href]')].find(element =>
            new URL(element.getAttribute('href') || element.getAttribute('data-href'), location.href).href === url);
          button?.click();
        })()`,
                },
              ],
              true,
            );
          } else {
            submitted = true;
            await browser.loadURL(action.url);
          }
        }
      } catch {
        // 登录、验证或手动导航可能销毁脚本上下文，后续页面加载时继续识别。
      }
    });
    await browser.loadURL(input.url || 'https://z-library.biz/');
  }

  private readonly onDownload = (
    _event: Electron.Event,
    item: DownloadItem,
    contents: WebContents,
  ) => {
    const context = this.contexts.get(contents?.id);
    if (!context) return;
    if (item.getTotalBytes() > 100 * 1024 * 1024) {
      item.cancel();
      dialog.showErrorBox('下载未保存', 'EPUB 文件超过 100 MB');
      return;
    }
    // 下载响应可能不带 .epub 后缀，格式由完成后的 EPUB 内容校验确定。
    const temporary = path.join(context.directory, `.zlibrary-${randomUUID()}.part`);
    item.setSavePath(temporary);
    item.on('updated', () => {
      if (item.getReceivedBytes() > 100 * 1024 * 1024) item.cancel();
    });
    item.once('done', (_downloadEvent, state) => {
      void this.finishDownload(item, state, temporary, context).catch((error) => {
        dialog.showErrorBox('下载处理未完成', error.message);
      });
    });
  };

  private async finishDownload(
    item: DownloadItem,
    state: string,
    temporary: string,
    context: { window: BrowserWindow; input: ZLibraryOpen },
  ) {
    try {
      if (state !== 'completed') throw new Error('下载已取消或中断，待收集保持不变');
      const result = await this.resources.acceptExternalEpub(
        temporary,
        item.getFilename(),
        context.input.pendingBookId,
      );
      const message = `${path.join(path.dirname(temporary), result.fileName)}\n${result.pendingRemoved ? '已移出待收集。' : '待收集保持不变。'}可在“本地书籍”中刷新查看。`;
      if (!context.window.isDestroyed()) {
        await dialog.showMessageBox(context.window, {
          type: 'info',
          title: 'EPUB 已保存',
          message,
          buttons: ['确定'],
        });
      }
    } finally {
      await fs.rm(temporary, { force: true });
    }
  }

  async onModuleDestroy() {
    this.browserSession?.removeListener('will-download', this.onDownload);
    for (const { window } of this.contexts.values()) {
      if (!window.isDestroyed()) window.close();
    }
    this.contexts.clear();
    this.browserSession?.flushStorageData();
    await this.browserSession?.cookies.flushStore();
  }
}

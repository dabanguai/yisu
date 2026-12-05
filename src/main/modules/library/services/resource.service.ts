import type {
  BookResource,
  BookStorageSettings,
  ResourceKey,
  ResourcePage,
  ResourceSearch,
} from '../../../../interface/Library';
import { createHash, randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { app, dialog, shell } from 'electron';
import * as JSZip from 'jszip';
import { BookService } from '../../book/services/book.service';
import { fetchResource, resourceJson } from './resource-http';

const WIKI = 'zh.wikisource.org';
const EXPORT = 'ws-export.wmcloud.org';
const GUTENDEX = 'gutendex.com';
// Gutenberg 公开镜像的机器人访问入口与普通网页浏览分开。
const GUTENBERG_FILES = 'aleph.gutenberg.org';

@Injectable()
export class ResourceService {
  private readonly downloading = new Map<string, Promise<{ fileName: string; reused: boolean }>>();

  constructor(
    private readonly config: ConfigService,
    private readonly books: BookService,
  ) {}

  async getBookStorage(): Promise<BookStorageSettings> {
    return { directory: await this.directory(), defaultDirectory: this.defaultDirectory() };
  }

  /** 路径由系统目录选择器提供，主进程确认可写后保存。 */
  async chooseBookStorage(): Promise<BookStorageSettings | null> {
    const result = await dialog.showOpenDialog({
      title: '选择书籍保存目录',
      defaultPath: await this.directory(),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const directory = result.filePaths[0];
    const probe = path.join(directory, `.yisu-write-${randomUUID()}.tmp`);
    await fs.writeFile(probe, '', { flag: 'wx' });
    await fs.rm(probe);
    const settingsFile = this.storageSettingsFile();
    await fs.mkdir(path.dirname(settingsFile), { recursive: true });
    const temporary = `${settingsFile}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temporary, JSON.stringify({ directory }), 'utf8');
      await fs.rename(temporary, settingsFile);
    } finally {
      await fs.rm(temporary, { force: true });
    }
    return this.getBookStorage();
  }

  async resetBookStorage(): Promise<BookStorageSettings> {
    await fs.rm(this.storageSettingsFile(), { force: true });
    return this.getBookStorage();
  }

  async search(query: ResourceSearch): Promise<ResourcePage> {
    if (query.source === 'gutenberg') {
      const data = await resourceJson(
        `https://${GUTENDEX}/books/?${new URLSearchParams({
          search: query.keyword,
          mime_type: 'application/epub+zip',

          page: String(query.page),
        })}`,
        [GUTENDEX],
      );
      return {
        items: (data.results || []).map((book: any) => this.gutenbergBook(book)).filter(Boolean),
        hasNext: Boolean(data.next),
      };
    }

    const authorInfo = await this.wikiQuery({
      action: 'query',
      titles: `Author:${query.keyword}`,
      redirects: '1',

      converttitles: '1',
    });
    const authorPage = Object.values(authorInfo.query?.pages || {}).find(
      (entry: any) => entry.ns === 102 && !('missing' in entry),
    ) as { title: string } | undefined;
    if (authorPage) {
      const author = await this.wikiQuery({
        action: 'parse',
        page: authorPage.title,
        prop: 'links',
      });
      const titles = [
        ...new Set<string>(
          (author.parse?.links || [])
            .filter((link: any) => link.ns === 0 && 'exists' in link && !/[/:：]/.test(link['*']))
            .map((link: any) => link['*']),
        ),
      ];
      const parsed = await Promise.all(
        titles.slice((query.page - 1) * 10, query.page * 10).map((title) => this.wikiBook(title)),
      );
      return {
        items: parsed.filter((book): book is BookResource => Boolean(book)),
        hasNext: titles.length > query.page * 10,
      };
    }

    const data = await this.wikiQuery({
      action: 'query',
      list: 'search',
      srsearch: query.keyword,

      srnamespace: '0',
      srlimit: '10',
      sroffset: String((query.page - 1) * 10),

      srprop: '',
    });
    const titles: string[] = (data.query?.search || []).map((result: any) => result.title);
    const candidates = [...new Set(titles)].filter((title) => !/[/:：]/.test(title)).slice(0, 20);
    const parsed = await Promise.all(candidates.map((title) => this.wikiBook(title)));
    return {
      items: parsed.filter((book): book is BookResource => Boolean(book)),
      hasNext: Boolean(data.continue),
    };
  }

  download(key: ResourceKey) {
    const name = this.fileName(key);
    const pending = this.downloading.get(name);
    if (pending) return pending;
    const task = this.downloadFile(key).finally(() => this.downloading.delete(name));
    this.downloading.set(name, task);
    return task;
  }

  async reveal(key: ResourceKey) {
    const file = await this.existingFile(key);
    shell.showItemInFolder(file);
  }

  async prepareImport(key: ResourceKey) {
    return this.books.prepareBookFile(await this.existingFile(key));
  }

  private async downloadFile(key: ResourceKey) {
    const directory = await this.directory();
    await fs.mkdir(directory, { recursive: true });
    const fileName = this.fileName(key);
    const destination = path.join(directory, fileName);
    try {
      await fs.access(destination);
      await this.validateEpub(destination);
      return { fileName, reused: true };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    const resource =
      key.source === 'wikisource'
        ? await this.wikiBook(key.id)
        : this.gutenbergBook(
            await resourceJson(`https://${GUTENDEX}/books/${key.id}/`, [GUTENDEX]),
          );
    if (!resource) throw new Error('该资源没有可用的 EPUB 下载入口');
    const response = await fetchResource(
      resource.downloadUrl,
      key.source === 'wikisource' ? [EXPORT] : [GUTENBERG_FILES],
      120000,
    );
    const temporary = path.join(directory, `${fileName}.${randomUUID()}.part`);
    try {
      const reader = response.body?.getReader();
      if (!reader) throw new Error('下载服务返回空文件');
      const handle = await fs.open(temporary, 'wx');
      let size = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 100 * 1024 * 1024) throw new Error('EPUB 文件超过 100 MB');
          await handle.writeFile(value);
        }
      } finally {
        await handle.close();
        await reader.cancel();
      }
      await this.validateEpub(temporary);
      await fs.rename(temporary, destination);
      return { fileName, reused: false };
    } finally {
      await fs.rm(temporary, { force: true });
    }
  }

  private async validateEpub(file: string) {
    try {
      const zip = await JSZip.loadAsync(await fs.readFile(file));
      if (
        (await zip.file('mimetype')?.async('string')) !== 'application/epub+zip' ||
        !zip.file('META-INF/container.xml')
      ) {
        throw new Error('invalid epub');
      }
    } catch {
      throw new Error('下载内容不是有效的 EPUB 文件');
    }
  }

  private defaultDirectory() {
    const configured = this.config.get<string>('EPUB_DOWNLOAD_DIR');
    if (configured && !path.isAbsolute(configured))
      throw new Error('EPUB_DOWNLOAD_DIR 必须是绝对路径');
    return configured || path.join(app.getPath('userData'), 'epubs');
  }

  private storageSettingsFile() {
    return path.join(app.getPath('userData'), 'book-storage.json');
  }

  private async directory(): Promise<string> {
    try {
      const saved = JSON.parse(await fs.readFile(this.storageSettingsFile(), 'utf8'));
      if (!saved || typeof saved.directory !== 'string' || !path.isAbsolute(saved.directory))
        throw new Error('书籍保存路径配置无效，请在设置中恢复默认目录');
      return saved.directory;
    } catch (error) {
      if (error.code === 'ENOENT') return this.defaultDirectory();
      if (error instanceof SyntaxError)
        throw new Error('书籍保存路径配置损坏，请在设置中恢复默认目录');
      throw error;
    }
  }

  private fileName(key: ResourceKey) {
    const label = [...key.id.replace(/[<>:"/\\|?*]/g, '_')]
      .filter((character) => character.charCodeAt(0) >= 32)
      .join('')
      .slice(0, 60);
    const hash = createHash('sha256').update(key.id).digest('hex').slice(0, 16);
    return `${key.source}-${label}-${hash}.epub`;
  }

  private async existingFile(key: ResourceKey) {
    const file = path.join(await this.directory(), this.fileName(key));
    try {
      await fs.access(file);
    } catch {
      throw new Error('文件尚未下载或已被移走，请重新下载');
    }
    return file;
  }

  private wikiQuery(params: Record<string, string>) {
    return resourceJson(
      `https://${WIKI}/w/api.php?${new URLSearchParams({ format: 'json', ...params })}`,
      [WIKI],
    );
  }

  private async wikiBook(title: string): Promise<BookResource | null> {
    if (/[/:：]/.test(title)) return null;
    const data = await this.wikiQuery({
      action: 'parse',
      page: title,
      redirects: '1',
      prop: 'text',
    });
    const html: string = data.parse?.text?.['*'] || '';
    // 排除重定向提示、消歧义及纯导航页，只保留带作品署名的正文入口。
    const authorLink = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].find(([anchor]) => {
      const href = anchor.match(/href="([^"]+)"/)?.[1] || '';
      return /\/wiki\/(?:Author|作者):/i.test(decodeURIComponent(href));
    });
    if (!authorLink || /mw-disambig/.test(html)) return null;
    const name = data.parse.title;
    return {
      source: 'wikisource',
      id: name,

      title: name,
      author: authorLink[0].replace(/<[^>]*>/g, '').trim(),

      language: 'zh',
      sourceUrl: `https://${WIKI}/wiki/${encodeURIComponent(name)}`,
      downloadUrl: `https://${EXPORT}/?${new URLSearchParams({ format: 'epub', lang: 'zh', page: name })}`,
    };
  }

  private gutenbergBook(book: any): BookResource | null {
    const url = book.formats?.['application/epub+zip'];
    if (typeof url !== 'string') return null;
    const target = new URL(url);
    if (!['www.gutenberg.org', 'gutenberg.org'].includes(target.hostname)) return null;
    const endpoint = target.pathname.match(/^\/ebooks\/(\d+)\.(epub3?)\.(images|noimages)$/);
    if (endpoint) {
      const [, id, format, images] = endpoint;
      if (id !== String(book.id)) return null;
      target.pathname = `/cache/epub/${id}/pg${id}${images === 'images' ? '-images' : ''}${format === 'epub3' ? '-3' : ''}.epub`;
    }
    // Gutendex 提供书目，电子书从允许程序访问的文件镜像获取。
    target.protocol = 'https:';
    target.hostname = GUTENBERG_FILES;
    return {
      source: 'gutenberg',
      id: String(book.id),

      title: book.title,
      author: (book.authors || []).map((author: any) => author.name).join('、'),
      language: (book.languages || []).join(', '),

      sourceUrl: `https://www.gutenberg.org/ebooks/${book.id}`,
      downloadUrl: target.href,
    };
  }
}

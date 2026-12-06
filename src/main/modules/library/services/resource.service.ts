import type {
  BookResource,
  BookStorageSettings,
  ResourceDownload,
  ResourceKey,
  ResourcePage,
  ResourceSearch,
} from '../../../../interface/Library';
import { createHash, randomUUID } from 'node:crypto';
import { constants as fsConstants } from 'node:fs';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { app, dialog, shell } from 'electron';
import * as JSZip from 'jszip';
import { Repository } from 'typeorm';
import { BookService } from '../../book/services/book.service';
import { PendingBookEntity } from '../entities/pending-book.entity';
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
    @InjectRepository(PendingBookEntity)
    private readonly pendingBooks: Repository<PendingBookEntity>,
  ) {}

  async getBookStorage(): Promise<BookStorageSettings> {
    return this.readStorageSettings();
  }

  /** 路径由系统目录选择器提供，主进程确认可写后保存。 */
  async chooseBookStorage(previousDirectory?: string): Promise<BookStorageSettings | null> {
    const settings = await this.getBookStorage();
    if (previousDirectory !== undefined && !settings.directories.includes(previousDirectory))
      throw new Error('保存目录已变更，请刷新设置后重试');
    const result = await dialog.showOpenDialog({
      title: '选择书籍保存目录',
      defaultPath: previousDirectory || settings.directory,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    const directory = result.filePaths[0];
    const probe = path.join(directory, `.yisu-write-${randomUUID()}.tmp`);
    await fs.writeFile(probe, '', { flag: 'wx' });
    await fs.rm(probe);
    const syncedBooks = await this.books.syncLocalPaths(directory);
    settings.directories = [
      ...new Set(
        previousDirectory
          ? settings.directories.map((item) => (item === previousDirectory ? directory : item))
          : [...settings.directories, directory],
      ),
    ];
    if (settings.directory === previousDirectory) settings.directory = directory;
    settings.directories = [
      settings.directory,
      ...settings.directories.filter((item) => item !== settings.directory),
    ];
    await this.saveStorageSettings(settings);
    return { ...settings, syncedBooks };
  }

  async setDefaultBookStorage(directory: string): Promise<BookStorageSettings> {
    const settings = await this.getBookStorage();
    if (!settings.directories.includes(directory)) throw new Error('请选择已添加的保存目录');
    const syncedBooks = await this.books.syncLocalPaths(directory);
    settings.directory = directory;
    settings.directories = [
      directory,
      ...settings.directories.filter((item) => item !== directory),
    ];
    await this.saveStorageSettings(settings);
    return { ...settings, syncedBooks };
  }

  async arrangeBookStorage(directories: string[]): Promise<BookStorageSettings> {
    const settings = await this.getBookStorage();
    if (directories.some((directory) => !settings.directories.includes(directory)))
      throw new Error('保存目录已变更，请刷新设置后重试');
    const directory = directories[0];
    const syncedBooks =
      directory === settings.directory ? 0 : await this.books.syncLocalPaths(directory);
    const arranged = { ...settings, directory, directories };
    await this.saveStorageSettings(arranged);
    return { ...arranged, syncedBooks };
  }

  private async saveStorageSettings(settings: BookStorageSettings) {
    const settingsFile = this.storageSettingsFile();
    await fs.mkdir(path.dirname(settingsFile), { recursive: true });
    const temporary = `${settingsFile}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(
        temporary,
        JSON.stringify({ directory: settings.directory, directories: settings.directories }),
        'utf8',
      );
      await fs.rename(temporary, settingsFile);
    } finally {
      await fs.rm(temporary, { force: true });
    }
  }

  async resetBookStorage(): Promise<BookStorageSettings> {
    const directory = this.defaultDirectory();
    await fs.mkdir(directory, { recursive: true });
    const syncedBooks = await this.books.syncLocalPaths(directory);
    await fs.rm(this.storageSettingsFile(), { force: true });
    return { ...(await this.getBookStorage()), syncedBooks };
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

  async download(key: ResourceDownload) {
    const name = this.fileName(key);
    let task = this.downloading.get(name);
    if (!task) {
      task = this.downloadFile(key).finally(() => this.downloading.delete(name));
      this.downloading.set(name, task);
    }
    const result = await task;
    // 仅按本次检索携带的书目编号清理，文件必须已经落盘并通过 EPUB 校验。
    if (key.pendingBookId) {
      await this.pendingBooks.delete(key.pendingBookId);
      return { ...result, pendingRemoved: true };
    }
    return result;
  }

  async reveal(key: ResourceKey) {
    const file = await this.existingFile(key);
    shell.showItemInFolder(file);
  }

  /** 浏览器完成下载后复用 EPUB 校验；仅精确匹配原书名及作者才清理待收集。 */
  async acceptExternalEpub(temporary: string, originalName: string, pendingBookId?: string) {
    if ((await fs.stat(temporary)).size > 100 * 1024 * 1024)
      throw new Error('EPUB 文件超过 100 MB');
    await this.validateEpub(temporary);
    const directory = path.dirname(temporary);
    const base =
      [...path.basename(originalName, path.extname(originalName)).replace(/[<>:"/\\|?*]/g, '_')]
        .filter((character) => character.charCodeAt(0) >= 32)
        .join('')
        .slice(0, 140) || 'book';
    const fileName = `${base}-${randomUUID().slice(0, 8)}.epub`;
    const destination = path.join(directory, fileName);
    await fs.copyFile(temporary, destination, fsConstants.COPYFILE_EXCL);
    let pendingRemoved = false;
    if (pendingBookId) {
      const pending = await this.pendingBooks.findOneBy({ id: pendingBookId });
      if (pending) {
        const metadata = await this.books.prepareBookFile(destination);
        const canonical = (value: string) =>
          value
            .normalize('NFKC')
            .replace(/[\p{P}\s]/gu, '')
            .toLowerCase();
        if (
          canonical(metadata.title) === canonical(pending.title) &&
          (!pending.author || canonical(metadata.author) === canonical(pending.author))
        ) {
          await this.pendingBooks.delete(pendingBookId);
          pendingRemoved = true;
        }
      }
    }
    return { fileName, pendingRemoved };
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
    return (await this.getBookStorage()).directory;
  }

  private async readStorageSettings(): Promise<BookStorageSettings> {
    const defaultDirectory = this.defaultDirectory();
    try {
      const saved = JSON.parse(await fs.readFile(this.storageSettingsFile(), 'utf8'));
      if (!saved || typeof saved.directory !== 'string' || !path.isAbsolute(saved.directory))
        throw new Error('书籍保存路径配置无效');
      const directories = saved.directories === undefined ? [saved.directory] : saved.directories;
      if (
        !Array.isArray(directories) ||
        !directories.length ||
        directories.some((item) => typeof item !== 'string' || !path.isAbsolute(item)) ||
        !directories.includes(saved.directory)
      ) {
        throw new Error('书籍保存路径配置无效');
      }
      return {
        directory: saved.directory,
        directories: [
          saved.directory,
          ...new Set<string>(directories.filter((item) => item !== saved.directory)),
        ],
        defaultDirectory,
      };
    } catch (error) {
      if (error.code === 'ENOENT')
        return { directory: defaultDirectory, directories: [defaultDirectory], defaultDirectory };
      if (error instanceof SyntaxError) throw new Error('书籍保存路径配置损坏');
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
    const settings = await this.getBookStorage();
    for (const directory of [
      settings.directory,
      ...settings.directories.filter((item) => item !== settings.directory),
    ]) {
      const file = path.join(directory, this.fileName(key));
      try {
        await fs.access(file);
        return file;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    throw new Error('文件尚未下载或已被移走，请重新下载');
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

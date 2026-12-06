import type { LocalBookPage } from '../../../../interface/Library';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { kindleFilesError } from '../../../../interface/Kindle';
import { BookEntity } from '../../book/entities/book.entity';
import { BookService } from '../../book/services/book.service';
import { KindleService } from './kindle.service';
import { ResourceService } from './resource.service';

const EXTENSIONS = ['.epub', '.txt', '.pdf'];

@Injectable()
export class LocalBooksService {
  constructor(
    private readonly storage: ResourceService,
    private readonly books: BookService,
    private readonly kindle: KindleService,
    @InjectRepository(BookEntity) private readonly repository: Repository<BookEntity>,
  ) {}

  async list(selectedDirectory?: string): Promise<LocalBookPage> {
    const directory = await this.directory(selectedDirectory);
    let entries: string[];
    try {
      entries = await fs.readdir(directory, { recursive: true });
    } catch (error) {
      if (error.code === 'ENOENT') return { directory, items: [] };
      throw new Error('无法读取书籍目录，请在设置中检查保存路径和访问权限');
    }
    const imported = await this.repository.find({
      where: { isDel: 0 },
      select: ['id', 'bookHashId'],
    });
    const items: LocalBookPage['items'] = [];
    for (const fileName of entries.sort((a, b) => a.localeCompare(b, 'zh-CN'))) {
      if (!EXTENSIONS.includes(path.extname(fileName).toLowerCase())) continue;
      const item = {
        fileName,

        title: path.basename(fileName, path.extname(fileName)),
        author: '',
        cover: '',
        size: 0,
        bookId: null as number | null,

        error: '',
      };
      try {
        const file = await this.resolveFile(directory, fileName);
        item.size = (await fs.stat(file)).size;
        const metadata = await this.books.prepareBookFile(file);
        item.title = metadata.title;
        item.author = metadata.author;
        item.cover = metadata.coverPath;
        item.bookId = imported.find((book) => book.bookHashId === metadata.fileHash)?.id || null;
      } catch {
        item.error = '无法读取书籍信息，请检查文件是否完整或仍在目录中';
      }
      items.push(item);
    }
    return { directory, items };
  }

  async prepare(fileName: string, selectedDirectory?: string) {
    const directory = await this.directory(selectedDirectory);
    return this.books.prepareBookFile(await this.resolveFile(directory, fileName));
  }

  async send(email: string, fileNames: string[], selectedDirectory?: string) {
    const status = this.kindle.status();
    if (!status.configured) throw new Error(status.configurationError);
    const directory = await this.directory(selectedDirectory);
    const files = [];
    for (const name of fileNames) {
      const file = await this.resolveFile(directory, name);
      files.push({ name: path.basename(file), file, size: (await fs.stat(file)).size });
    }
    const error = kindleFilesError(files, status.maxTotalBytes);
    if (error) throw new Error(error);
    const attachments = [];
    for (const file of files) {
      attachments.push({ name: file.name, data: await fs.readFile(file.file) });
    }
    return this.kindle.send({ email, files: attachments });
  }

  private async directory(selected?: string) {
    const settings = await this.storage.getBookStorage();
    if (selected === undefined) return settings.directory;
    if (!settings.directories.includes(selected)) throw new Error('保存目录已变更，请刷新后重试');
    return selected;
  }

  /** IPC 仅接收目录内相对文件名，解析真实路径以阻止符号链接越过所选目录。 */
  private async resolveFile(directory: string, fileName: string) {
    const root = await fs.realpath(directory);
    const file = await fs.realpath(path.resolve(root, fileName));
    const relative = path.relative(root, file);
    if (
      relative === '..' ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative) ||
      !EXTENSIONS.includes(path.extname(file).toLowerCase()) ||
      !(await fs.stat(file)).isFile()
    ) {
      throw new Error('只能访问书籍保存目录内的 EPUB、TXT 和 PDF 文件');
    }
    return file;
  }
}

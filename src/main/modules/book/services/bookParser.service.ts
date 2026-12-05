import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import * as JSZip from 'jszip';
import { parseString } from 'xml2js';
import { BOOK_CONSTANT } from '../constants/book.constant';

@Injectable()
export class BookParserService {
  private readonly logger = new Logger(BookParserService.name);

  /**
   * 解析电子书文件
   * @param filePath 电子书文件路径
   * @returns 解析后的书籍信息
   */
  async parseBook(filePath: string): Promise<BookInfo> {
    const extension = path.extname(filePath).toLowerCase();

    switch (extension) {
      case '.epub':
        return this.parseEpub(filePath);
      case '.txt':
        return this.parseTxt(filePath);
      case '.pdf':
        return this.parsePdf(filePath);
      default:
        throw new Error(`Unsupported file format: ${extension}`);
    }
  }

  /**
   * 解析EPUB文件
   * @param filePath EPUB文件路径
   */
  private async parseEpub(filePath: string): Promise<BookInfo> {
    try {
      // 读取EPUB文件（ZIP格式）
      const data = fs.readFileSync(filePath);
      const zip = await JSZip.loadAsync(data);

      // 解析容器文件
      const containerXml = await zip.file('META-INF/container.xml')?.async('string');
      if (!containerXml) {
        throw new Error('Invalid EPUB: Missing container.xml');
      }

      const container = await this.parseXml(containerXml);
      const rootFilePath = container.container.rootfiles[0].rootfile[0].$['full-path'];

      // 解析根文件（通常是.opf文件）
      const rootFile = await zip.file(rootFilePath)?.async('string');
      if (!rootFile) {
        throw new Error(`Invalid EPUB: Missing root file ${rootFilePath}`);
      }

      const packageDoc = await this.parseXml(rootFile);
      const metadata = packageDoc.package.metadata[0];
      const manifest = packageDoc.package.manifest[0].item;
      const spine = packageDoc.package.spine[0].itemref;
      const xmlText = (value: any): string => (typeof value === 'string' ? value : value?._ || '');

      // 提取元数据
      const bookInfo: BookInfo = {
        title: xmlText(metadata['dc:title']?.[0]) || path.basename(filePath, '.epub'),
        author: xmlText(metadata['dc:creator']?.[0]) || 'Unknown',
        language: xmlText(metadata['dc:language']?.[0]) || 'en',
        publisher: xmlText(metadata['dc:publisher']?.[0]),
        description: xmlText(metadata['dc:description']?.[0]),
        chapters: [],
      };

      // 构建章节列表
      const tocId = packageDoc.package.spine[0].$?.toc || 'ncx';
      const tocItem = manifest.find((item) => item.$?.id === tocId);

      if (tocItem) {
        const tocPath = path.posix.join(
          path.posix.dirname(rootFilePath),
          decodeURIComponent(tocItem.$?.href),
        );
        const tocContent = await zip.file(tocPath)?.async('string');

        if (tocContent) {
          const tocDoc = await this.parseXml(tocContent);
          bookInfo.chapters = this.extractChaptersFromToc(tocDoc);
          for (const chapter of bookInfo.chapters) {
            if (chapter.content.startsWith('Content from ')) {
              chapter.content = `Content from ${path.posix.join(path.posix.dirname(tocPath), chapter.content.slice(13))}`;
            }
          }
        }
      }

      // 如果没有目录，则使用spine中的项目作为章节
      if (bookInfo.chapters.length === 0) {
        bookInfo.chapters = spine
          .map((item, index) => {
            const document = manifest.find((entry) => entry.$?.id === item.$?.idref);
            const href = document?.$?.href;
            return {
              id: `chapter-${index}`,
              title: `Chapter ${index + 1}`,

              order: index,
              content: href
                ? `Content from ${path.posix.join(path.posix.dirname(rootFilePath), decodeURIComponent(href))}`
                : '',
            };
          })
          .filter((chapter) => chapter.content);
      }

      return bookInfo;
    } catch (error) {
      throw new Error(`Failed to parse EPUB: ${error.message}`);
    }
  }

  /**
   * 解析TXT文件
   * @param filePath TXT文件路径
   */
  private async parseTxt(filePath: string): Promise<BookInfo> {
    const content = fs.readFileSync(filePath, 'utf-8');
    const fileName = path.basename(filePath, '.txt');

    // 简单分割章节（假设章节以"第X章"开头）
    const chapterRegex = /(第[零一二三四五六七八九十百千]+章\s+[^\n]+)/g;
    const matches = content.match(chapterRegex) || [];

    const chapters: Chapter[] = [];
    let lastIndex = 0;

    matches.forEach((match: string, index) => {
      const start = content.indexOf(match, lastIndex);
      const end =
        index < matches.length - 1
          ? content.indexOf(matches[index + 1], start + match.length)
          : content.length;

      chapters.push({
        id: `chapter-${index}`,
        title: match.trim(),
        order: index,
        content: content.substring(start, end),
      });

      lastIndex = end;
    });

    // 如果没有找到章节，将整个文件作为一个章节
    if (chapters.length === 0) {
      chapters.push({
        id: 'chapter-0',
        title: fileName,
        order: 0,
        content,
      });
    }

    return {
      title: fileName,
      author: 'Unknown',
      language: 'zh',
      publisher: '',
      description: '',
      chapters,
    };
  }

  /**
   * 解析PDF文件（简化版）
   * @param filePath PDF文件路径
   */
  private async parsePdf(filePath: string): Promise<BookInfo> {
    // 实际应用中需要使用PDF解析库如pdf-parse
    const fileName = path.basename(filePath, '.pdf');

    return {
      title: fileName,
      author: 'Unknown',
      language: 'en',
      publisher: '',
      description: '',
      chapters: [
        {
          id: 'chapter-0',
          title: fileName,
          order: 0,
          content: 'PDF content extraction requires additional libraries',
        },
      ],
    };
  }

  /**
   * 从目录文件中提取章节
   * @param tocDoc 解析后的目录XML文档
   */
  private extractChaptersFromToc(tocDoc: any): Chapter[] {
    const chapters: Chapter[] = [];

    const navMap = tocDoc.ncx.navMap?.[0]?.navPoint || [];
    this.processNavPoints(navMap, chapters, 0);

    return chapters;
  }

  /**
   * 递归处理导航点
   * @param navPoints 导航点数组
   * @param chapters 章节数组
   * @param depth 当前深度
   */
  private processNavPoints(navPoints: any[], chapters: Chapter[], depth: number) {
    navPoints.forEach((navPoint) => {
      const title = navPoint.navLabel?.[0]?.text?.[0] || `Chapter ${chapters.length + 1}`;
      const contentSrc = navPoint.content?.[0]?.$?.src || '';

      chapters.push({
        id: navPoint.$?.id || `chapter-${chapters.length}`,
        title,
        order: chapters.length,
        depth,
        content: contentSrc ? `Content from ${contentSrc}` : '',
      });

      // 处理子章节
      if (navPoint.navPoint) {
        this.processNavPoints(navPoint.navPoint, chapters, depth + 1);
      }
    });
  }

  /**
   * 解析XML字符串
   * @param xml XML字符串
   */
  private parseXml(xml: string): Promise<any> {
    return new Promise((resolve, reject) => {
      parseString(xml, (err, result) => {
        if (err) {
          reject(err);
        } else {
          resolve(result);
        }
      });
    });
  }

  public async calculateFileHash(filePath: string): Promise<string> {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);

    return new Promise((resolve, reject) => {
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  public async extractCoverImage(bookPath: string, fileHash: string) {
    try {
      const ext = path.extname(bookPath).toLowerCase();
      this.logger.log('Extracting cover image for book . bookPath:', bookPath);
      if (ext === '.epub') {
        const data = fs.readFileSync(bookPath);
        const zip = await JSZip.loadAsync(data);

        const coverImages = Object.keys(zip.files).filter(
          (name) => name.toLowerCase().includes('cover') && /\.(?:jpg|jpeg|png|gif)$/i.test(name),
        );
        this.logger.log('coverImages', coverImages);
        if (coverImages.length > 0) {
          const coverImage = coverImages[0];
          const coverData = await zip.file(coverImage).async('nodebuffer');
          this.logger.log('coverData', coverData);
          const coverExt = path.extname(coverImage);
          const coverPath = path.join(BOOK_CONSTANT.COVER_SERVER_PATH, `${fileHash}${coverExt}`);

          // 确保目录存在
          const coverDir = path.dirname(coverPath);
          this.logger.log('coverDir directory:', coverDir);
          if (!fs.existsSync(coverDir)) {
            fs.mkdirSync(coverDir, { recursive: true });
            this.logger.log('Creating directory:', coverDir);
          }

          fs.writeFileSync(coverPath, coverData);
          return `local://img/cover/${fileHash}${coverExt}`;
        }
      }
      return null;
    } catch (error) {
      this.logger.error('Failed to extract cover image:', error);
      return null;
    }
  }

  /**
   * 提取EPUB章节的实际内容
   * @param bookPath EPUB文件路径
   * @param contentSrc 章节内容源路径（从目录中提取）
   */
  async getEpubChapterContent(bookPath: string, contentSrc: string): Promise<string> {
    try {
      const data = fs.readFileSync(bookPath);
      this.logger.log('Reading EPUB file:', data);
      const zip = await JSZip.loadAsync(data);

      // 从contentSrc中提取实际的文件路径
      const fullPath = contentSrc.replace('Content from ', '').trim();
      const [encodedFilePath, fragment] = fullPath.split('#');
      const filePath = decodeURIComponent(encodedFilePath);
      this.logger.log('fullPath', fullPath);
      this.logger.log('fragment', fragment);

      // 尝试直接查找文件
      let chapterFile = zip.file(filePath);
      this.logger.log('chapterFile', chapterFile);

      // 如果没找到，尝试从OPF根目录开始查找
      if (!chapterFile) {
        // 重新解析获取OPF文件路径
        const containerXml = await zip.file('META-INF/container.xml')?.async('string');
        if (!containerXml) {
          throw new Error('Invalid EPUB: Missing container.xml');
        }

        const container = await this.parseXml(containerXml);
        const rootFilePath = container.container.rootfiles[0].rootfile[0].$['full-path'];
        const rootDir = path.posix.dirname(rootFilePath);

        // 尝试相对于根目录的路径
        const relativePath = path.posix.join(rootDir, filePath);
        chapterFile = zip.file(relativePath);
      }

      if (!chapterFile) {
        throw new Error(`Chapter content file not found: ${filePath}`);
      }

      // 读取章节内容
      const chapterContent = await chapterFile.async('string');

      // 清理HTML/XML标签，提取纯文本内容
      return this.extractTextFromHtml(chapterContent);
    } catch (error) {
      console.error('Failed to extract EPUB chapter content:', error);
      throw new Error(`Failed to get chapter content: ${error.message}`);
    }
  }

  /**
   * 从HTML/XML中提取纯文本内容
   * @param html HTML/XML字符串
   */
  private extractTextFromHtml(html: string): string {
    if (!html) {
      this.logger.error('Invalid HTML:', html);
      return '';
    }
    // 移除HTML标签
    let text = html.replace(/<[^>]*>/g, '');

    // 处理HTML实体
    text = text
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'");

    // 清理多余的空白字符
    text = text.replace(/\s+/g, ' ').trim();

    return text;
  }
}

// 书籍信息接口
export interface BookInfo {
  title: string;
  author: string;
  language: string;
  publisher: string;
  description: string;
  chapters: Chapter[];
}

// 章节接口
export interface Chapter {
  id: string;
  title: string;
  order: number;
  depth?: number;
  content: string;
}

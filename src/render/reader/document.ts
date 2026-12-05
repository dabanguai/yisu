import type { ReaderDocument, ReaderLocator } from '../../interface/Reader';
import JSZip from 'jszip';

const engineBase = () => new URL('vendor/foliate-js/', document.baseURI);
export function loadEngine(module: string) {
  return import(/* @vite-ignore */ new URL(module, engineBase()).href);
}

/** EPUB 文档禁止脚本、嵌套浏览器和表单；原书样式及包内资源由引擎继续解析。 */
export function secureMarkup(source: string, svg = false): string {
  let doc = new DOMParser().parseFromString(
    source,
    svg ? 'image/svg+xml' : 'application/xhtml+xml',
  );
  if (doc.querySelector('parsererror')) doc = new DOMParser().parseFromString(source, 'text/html');
  for (const element of [...doc.querySelectorAll('*')]) {
    if (
      ['script', 'iframe', 'object', 'embed', 'base', 'form', 'foreignobject'].includes(
        element.localName.toLowerCase(),
      ) ||
      (element.localName === 'meta' && /refresh/i.test(element.getAttribute('http-equiv') || ''))
    ) {
      element.remove();
      continue;
    }
    for (const attribute of [...element.attributes]) {
      const normalizedUrl = Array.from(attribute.value)
        .filter((character) => !/\s/.test(character) && character.charCodeAt(0) > 31)
        .join('');
      if (
        /^on/i.test(attribute.name) ||
        (['href', 'src', 'action'].includes(attribute.localName) &&
          /^(?:javascript|vbscript|data):/i.test(normalizedUrl) &&
          !/^data:image\//i.test(attribute.value))
      ) {
        element.removeAttributeNode(attribute);
      }
    }
  }
  if (!svg) {
    let head = doc.querySelector('head');
    if (!head) {
      head = doc.createElementNS('http://www.w3.org/1999/xhtml', 'head');
      doc.documentElement.prepend(head);
    }
    const policy = doc.createElementNS('http://www.w3.org/1999/xhtml', 'meta');
    policy.setAttribute('http-equiv', 'Content-Security-Policy');
    policy.setAttribute(
      'content',
      "default-src 'none'; script-src 'none'; style-src 'unsafe-inline' blob:; img-src blob: data:; font-src blob: data:; media-src blob: data:; form-action 'none'; base-uri 'none'",
    );
    head.prepend(policy);
  }
  return new XMLSerializer().serializeToString(doc);
}

export function textOffset(root: Element, node: Node, offset: number): number {
  const prefix = root.ownerDocument.createRange();
  prefix.selectNodeContents(root);
  prefix.setEnd(node, offset);
  return prefix.toString().length;
}

export function textRange(
  doc: Document,
  start: number,
  end = start,
  root = doc.querySelector('main') || doc.body,
): Range {
  const nodes: Text[] = [];
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  const length = nodes.reduce((sum, node) => sum + node.length, 0);
  if (start > length || end > length || start < 0 || end < start)
    throw new Error('文本位置超出章节范围');
  const point = (offset: number): [Node, number] => {
    for (const node of nodes) {
      if (offset <= node.length) return [node, offset];
      offset -= node.length;
    }
    return [root, 0];
  };
  const range = doc.createRange();
  range.setStart(...point(start));
  range.setEnd(...point(end));
  return range;
}

function textBook(source: ReaderDocument) {
  const urls = new Map<string, string>();
  const createDocument = (content: string, chapterId: string) => {
    const doc = new DOMParser().parseFromString(
      '<!doctype html><html><head></head><body><main style="white-space:pre-wrap;overflow-wrap:anywhere"></main></body></html>',
      'text/html',
    );
    const text = content.replace(/\r\n?/g, '\n');
    const main = doc.querySelector('main')!;
    const notes = new Map<string, { start: number; end: number }>();
    for (const match of text.matchAll(/^\[(\d+)\][^\n]*$/gm)) {
      notes.set(match[1], { start: match.index!, end: match.index! + match[0].length });
    }
    let offset = 0;
    for (const match of text.matchAll(/\[(\d+)\]/g)) {
      const note = notes.get(match[1]);
      if (!note || match.index === note.start) continue;
      main.append(doc.createTextNode(text.slice(offset, match.index)));
      const reference = doc.createElement('a');
      reference.setAttribute('role', 'doc-noteref');
      reference.setAttribute('href', `${chapterId}@${note.start}:${note.end}`);
      reference.textContent = match[0];
      main.append(reference);
      offset = match.index! + match[0].length;
    }
    main.append(doc.createTextNode(text.slice(offset)));
    return new DOMParser().parseFromString(
      secureMarkup(new XMLSerializer().serializeToString(doc)),
      'text/html',
    );
  };
  return {
    metadata: { title: source.title, language: 'zh' },
    dir: 'ltr',

    rendition: { layout: 'reflowable' },
    toc: source.chapters.map((chapter) => ({ label: chapter.title, href: chapter.chapterId })),
    sections: source.chapters.map((chapter) => ({
      id: chapter.chapterId,

      size: Math.max(1, chapter.content?.length || 0),
      createDocument: async () => createDocument(chapter.content || '', chapter.chapterId),
      load: async () => {
        if (!urls.has(chapter.chapterId)) {
          urls.set(
            chapter.chapterId,
            URL.createObjectURL(
              new Blob(
                [
                  new XMLSerializer().serializeToString(
                    createDocument(chapter.content || '', chapter.chapterId),
                  ),
                ],
                { type: 'text/html' },
              ),
            ),
          );
        }
        return urls.get(chapter.chapterId);
      },
      unload: () => {
        const url = urls.get(chapter.chapterId);
        if (url) URL.revokeObjectURL(url);
        urls.delete(chapter.chapterId);
      },
    })),
    splitTOCHref: (href: string) => [href.split('@')[0], null],
    getTOCFragment: (doc: Document) => doc.querySelector('main'),
    resolveHref: (href: string) => {
      const [id, offsets] = href.split('@');
      const index = source.chapters.findIndex((chapter) => chapter.chapterId === id);
      if (index < 0) throw new Error('章节不存在');
      const [start = 0, end = start] = (offsets || '0').split(':').map(Number);
      return { index, anchor: (doc: Document) => textRange(doc, start, end) };
    },
    isExternal: () => false,
    destroy: () => {
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    },
  };
}

export async function createBookDocument(source: ReaderDocument) {
  if (source.format === 'txt') return textBook(source);
  const zip = await JSZip.loadAsync(source.data!);
  const file = (name: string) => zip.file(name) || zip.file(decodeURI(name));
  const { EPUB } = await loadEngine('epub.js');
  return new EPUB({
    loadText: async (name: string) => {
      const text = await file(name)?.async('string');
      if (!text) return null;
      return /\.(?:x?html?|svg)$/i.test(name) || /<(?:\w+:)?html[\s>]/i.test(text)
        ? secureMarkup(text, /\.svg$/i.test(name))
        : text;
    },
    loadBlob: async (name: string) => {
      const entry = file(name);
      if (!entry) return null;
      return /\.svg$/i.test(name)
        ? new Blob([secureMarkup(await entry.async('string'), true)], { type: 'image/svg+xml' })
        : entry.async('blob');
    },
    getSize: (name: string) => (file(name) as any)?._data?.uncompressedSize || 1,
    sha1: async (data: Uint8Array) =>
      new Uint8Array(await crypto.subtle.digest('SHA-1', data as BufferSource)),
  }).init();
}

export function locatorTarget(locator: ReaderLocator, source: ReaderDocument): string {
  if (locator.bookHash !== source.bookHash) throw new Error('书籍文件已变化，无法恢复旧位置');
  if (locator.type === 'epub-cfi') {
    if (source.format !== 'epub') throw new Error('阅读位置与书籍格式不匹配');
    return locator.value;
  }
  const chapter = source.chapters.find((item) => item.id === locator.chapterId);
  if (source.format !== 'txt' || !chapter) throw new Error('摘录所属章节不存在');
  return `${chapter.chapterId}@${locator.value}`;
}

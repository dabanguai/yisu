import type {
  ReaderChapter,
  ReaderDocument,
  ReaderLocator,
  ReaderMark,
  ReaderMarkStyle,
  ReadingPosition,
} from '../../interface/Reader';
import { createBookDocument, loadEngine, locatorTarget, textOffset, textRange } from './document';
import { replaceMarks } from './marks';

interface LocationDetail {
  cfi: string;
  range: Range;
  fraction: number;
  section: { current: number; total: number };
  tocItem?: { href: string; label: string };
}

export interface ReaderSelection {
  text: string;
  locator: ReaderLocator;
  chapterId: number;
}

export interface ReaderContextMenu {
  x: number;
  y: number;
  bottom: number;
}

export interface Contents {
  doc: Document;
  index: number;
  overlayer?: {
    add: (key: string, range: Range, draw: unknown, options: unknown) => void;
    remove: (key: string) => void;
    hitTest: (point: { x: number; y: number }) => [string?, Range?];
  };
}
export interface FoliateView extends HTMLElement {
  book: any;
  renderer: {
    setAttribute: (name: string, value: string) => void;
    setStyles?: (style: string) => void;
    getContents: () => Contents[];
    goTo: (target: unknown) => Promise<void>;
    atStart: boolean;
    atEnd: boolean;
  };
  open: (book: unknown) => Promise<void>;
  init: (options: unknown) => Promise<void>;
  goTo: (target: string | number) => Promise<unknown>;
  resolveNavigation: (target: string) => {
    index: number;
    anchor?: (doc: Document) => Range | Element | number;
  };
  getCFI: (index: number, range: Range) => string;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  close: () => void;
  deselect: () => void;
  addAnnotation: (annotation: { value: string }) => Promise<void>;
  deleteAnnotation: (annotation: { value: string }) => Promise<void>;
}

export class ReaderSession {
  view!: FoliateView;
  book: any;
  private disposed = false;
  private cleanups: Array<() => void> = [];
  private highlight = '';
  private location?: LocationDetail;
  private marks: ReaderMark[];
  private overlayer: any;
  private drawn = new Map<Document, string[]>();
  private selected?: { doc: Document; index: number; range: Range };

  constructor(
    readonly source: ReaderDocument,
    private readonly onPosition: (position: Omit<ReadingPosition, 'bookId'>) => void,
    private readonly onSelection: (selection: ReaderSelection | null) => void,
    private readonly onFootnote: (text: string) => void,
    private readonly onTurn: (direction: 'prev' | 'next') => void = () => {},
    private readonly onContextMenu: (point: ReaderContextMenu) => void = () => {},
    private readonly onKeydown: (event: KeyboardEvent) => void = () => {},
  ) {
    this.marks = source.marks;
  }

  async open(container: HTMLElement) {
    await loadEngine('view.js');
    if (this.disposed) return;
    this.book = await createBookDocument(this.source);
    if (this.disposed) {
      this.book.destroy?.();
      return;
    }
    this.view = document.createElement('foliate-view') as FoliateView;
    this.view.style.cssText = 'display:block;width:100%;height:100%';
    container.replaceChildren(this.view);
    this.listen(this.view, 'load', (event: CustomEvent<Contents>) => {
      const { doc, index } = event.detail;
      this.listen(doc, 'pointerdown', () => {
        this.selected = undefined;
        this.onSelection(null);
      });
      this.listen(doc, 'keydown', this.onKeydown);
      this.listen(doc, 'mouseup', (event: MouseEvent) => {
        if (event.button === 0) this.capture(doc, index);
      });
      this.listen(doc, 'keyup', () => this.capture(doc, index));
      this.listen(doc, 'click', (event: MouseEvent) => {
        if (event.button !== 0) return;
        const target = event.target as Element;
        if (target.closest('a, button, input, textarea, select')) return;
        if (!doc.getSelection()?.toString().trim()) {
          const contents = this.view.renderer.getContents().find((item) => item.doc === doc);
          const [key, range] =
            contents?.overlayer?.hitTest({ x: event.clientX, y: event.clientY }) || [];
          if (key?.startsWith('reader-mark-') && range) {
            const selection = doc.getSelection();
            selection?.removeAllRanges();
            selection?.addRange(range);
            this.capture(doc, index);
            return;
          }
        }
        const frame = doc.defaultView!.frameElement!.getBoundingClientRect();
        this.turnAt(frame.left + event.clientX);
      });
      this.listen(doc, 'contextmenu', (event: MouseEvent) => {
        if (!this.capture(doc, index)) return;
        event.preventDefault();
      });
    });
    // 正文事件不跨 iframe 冒泡；外侧留白由阅读容器接收。
    this.listen(this.view, 'click', (event: MouseEvent) => {
      if (event.button === 0) this.turnAt(event.clientX);
    });
    this.listen(this.view, 'relocate', (event: CustomEvent<LocationDetail>) => {
      const detail = event.detail;
      this.location = detail;
      const index = detail.section?.current || 0;
      const chapter = this.chapter(index, detail.tocItem?.href);
      const start = detail.range?.cloneRange();
      start?.collapse(true);
      const locator = this.locator(index, start, chapter);
      this.onPosition({
        locator,
        fraction: Math.max(0, Math.min(1, detail.fraction || 0)),
        chapterTitle: detail.tocItem?.label || chapter?.title || '',
      });
      this.renderMarks();
      // 键盘选区和焦点滚动也会触发 relocate，需在排版完成后重新锚定菜单。
      const selected = this.selected;
      if (selected && this.view.renderer.getContents().some(({ doc }) => doc === selected.doc)) {
        this.capture(selected.doc, selected.index);
      } else {
        this.onSelection(null);
      }
    });
    this.listen(this.view, 'external-link', (event: Event) => event.preventDefault());
    this.listen(this.view, 'link', (event: CustomEvent<{ a: Element; href: string }>) => {
      const { a, href } = event.detail;
      if (
        a.getAttributeNS('http://www.idpf.org/2007/ops', 'type')?.split(/\s/).includes('noteref') ||
        a.getAttribute('role') === 'doc-noteref'
      ) {
        event.preventDefault();
        void this.footnote(href).catch(() => this.onFootnote('无法读取这条注释'));
      }
    });
    const { Overlayer } = await loadEngine('overlayer.js');
    this.overlayer = Overlayer;
    if (this.disposed) return;
    this.listen(this.view, 'draw-annotation', (event: CustomEvent) => {
      event.detail.draw(Overlayer.highlight, { color: '#f6d77a' });
    });
    this.listen(this.view, 'create-overlay', () => {
      // 引擎先发出事件再挂载覆盖层，在当前事件完成后恢复本章标记。
      queueMicrotask(() => {
        if (!this.disposed) this.renderMarks();
      });
    });
    await this.view.open(this.book);
    if (this.disposed) {
      this.view.close();
      this.book.destroy?.();
      return;
    }
    this.view.renderer.setAttribute('max-column-count', '1');
    this.view.renderer.setAttribute('margin', '24px');
    this.setFontSize(18);
    await this.view.init({});
  }

  setFontSize(size: number) {
    const theme = getComputedStyle(document.documentElement);
    const textColor = theme.getPropertyValue('--reader-text').trim();
    const linkColor = theme.getPropertyValue('--app-accent').trim();
    this.view?.renderer?.setStyles?.(
      // EPUB 常为正文节点单独指定 px/pt 字号；只修改根节点无法改变实际正文。
      `html, body { font-size: ${size}px !important; }
       html, body { background: transparent !important; color-scheme: ${theme.colorScheme} !important; }
       body, body * { color: ${textColor} !important; background-color: transparent !important; }
       a, a * { color: ${linkColor} !important; }
       body { line-height: 1.8 !important; padding: 12px !important; }
       body * { font-size: inherit !important; }
       body h1 { font-size: 1.6em !important; } body h2 { font-size: 1.35em !important; }
       body h3 { font-size: 1.15em !important; }
       img, svg { max-width: 100%; }`,
    );
  }

  private turnAt(clientX: number) {
    if (this.view.renderer.getContents().some(({ doc }) => doc.getSelection()?.toString().trim()))
      return;
    // 分页 iframe 横向包含整章，点击区域以可见阅读区为准。
    const surface = this.view.getBoundingClientRect();
    const x = clientX - surface.left;
    if (x < surface.width * 0.25) this.onTurn('prev');
    else if (x > surface.width * 0.75) this.onTurn('next');
  }

  private listen(target: EventTarget, name: string, handler: (event: any) => void) {
    target.addEventListener(name, handler);
    this.cleanups.push(() => target.removeEventListener(name, handler));
  }

  private chapter(index: number, href?: string): ReaderChapter | undefined {
    if (this.source.format === 'txt') return this.source.chapters[index];
    const normalize = (value: string) => decodeURI(value).split('#')[0];
    const path = normalize(href || this.book.sections[index]?.id || '');
    const matches = this.source.chapters.filter((chapter) => normalize(chapter.href) === path);
    return matches.find((chapter) => chapter.href === href) || matches[0];
  }

  private locator(index: number, range?: Range, chapter?: ReaderChapter): ReaderLocator {
    let value = '';
    if (this.source.format === 'epub') {
      value = this.view.getCFI(index, range!);
    } else {
      const root = range?.startContainer.ownerDocument?.querySelector('main');
      const start = root && range ? textOffset(root, range.startContainer, range.startOffset) : 0;
      const end = root && range ? textOffset(root, range.endContainer, range.endOffset) : start;
      value = `${start}:${end}`;
    }
    return {
      type: this.source.format === 'epub' ? 'epub-cfi' : 'text-offset',
      bookHash: this.source.bookHash,
      chapterId: chapter?.id,
      value,
    };
  }

  private capture(doc: Document, index: number) {
    const selection = doc.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const chapter = this.chapter(index, this.location?.tocItem?.href);
    if (!range || !selection?.toString().trim() || !chapter) {
      this.selected = undefined;
      this.onSelection(null);
      return null;
    }
    const value = {
      text: selection.toString().trim(),
      locator: this.locator(index, range, chapter),
      chapterId: chapter.id,
    };
    this.selected = { doc, index, range: range.cloneRange() };
    this.onSelection(value);
    const frame = doc.defaultView!.frameElement!.getBoundingClientRect();
    const surface = this.view.getBoundingClientRect();
    const rects = [...range.getClientRects()].filter(
      (item) =>
        frame.left + item.right > surface.left &&
        frame.left + item.left < surface.right &&
        frame.top + item.bottom > surface.top &&
        frame.top + item.top < surface.bottom,
    );
    const rect = rects[0];
    if (rect) {
      this.onContextMenu({
        x: Math.max(surface.left, Math.min(surface.right, frame.left + rect.left + rect.width / 2)),
        y: Math.max(surface.top, frame.top + Math.min(...rects.map((item) => item.top))),
        bottom: Math.min(surface.bottom, frame.top + Math.max(...rects.map((item) => item.bottom))),
      });
    }
    return value;
  }

  private markRange(mark: ReaderMark, doc: Document, index: number): Range | undefined {
    const resolved = this.view.resolveNavigation(locatorTarget(mark.locator, this.source));
    return resolved.index === index ? (resolved.anchor!(doc) as Range) : undefined;
  }

  private spans(doc: Document, index: number) {
    const root = doc.body;
    return this.marks.flatMap((mark) => {
      const range = this.markRange(mark, doc, index);
      return range
        ? [
            {
              mark,
              start: textOffset(root, range.startContainer, range.startOffset),
              end: textOffset(root, range.endContainer, range.endOffset),
            },
          ]
        : [];
    });
  }

  selectionMarks() {
    if (!this.selected) return [];
    const { doc, index, range } = this.selected;
    const root = doc.body;
    const start = textOffset(root, range.startContainer, range.startOffset);
    const end = textOffset(root, range.endContainer, range.endOffset);
    return this.spans(doc, index)
      .filter((span) => span.end > start && span.start < end)
      .map((span) => span.mark);
  }

  prepareMark(style: ReaderMarkStyle | null, color: string): ReaderMark[] {
    if (!this.selected) throw new Error('请先选中文字');
    const { doc, index, range } = this.selected;
    const chapter = this.chapter(index, this.location?.tocItem?.href);
    const root = doc.body;
    const start = textOffset(root, range.startContainer, range.startOffset);
    const end = textOffset(root, range.endContainer, range.endOffset);
    const spans = this.spans(doc, index);
    const current = new Set(spans.map((span) => span.mark));
    const marks = this.marks.filter((mark) => !current.has(mark));
    marks.push(
      ...replaceMarks(spans, start, end, style, (mark, from, to) => ({
        ...mark,

        locator: this.locator(index, textRange(doc, from, to, root), chapter),
      })),
    );
    if (style) marks.push({ style, color, locator: this.locator(index, range, chapter) });
    return marks;
  }

  setMarks(marks: ReaderMark[]) {
    this.marks = marks;
    this.renderMarks();
  }

  private renderMarks() {
    for (const { doc, index, overlayer } of this.view.renderer.getContents()) {
      if (!overlayer) continue;
      for (const key of this.drawn.get(doc) || []) overlayer.remove(key);
      const keys: string[] = [];
      this.marks.forEach((mark, number) => {
        const range = this.markRange(mark, doc, index);
        if (!range) return;
        const key = `reader-mark-${number}`;
        overlayer.add(key, range, this.overlayer[mark.style], { color: mark.color });
        keys.push(key);
      });
      this.drawn.set(doc, keys);
    }
  }

  private async footnote(href: string) {
    const target = this.view.resolveNavigation(href);
    if (!target || target.index < 0) return;
    const doc = await this.book.sections[target.index].createDocument();
    const anchor = target.anchor?.(doc);
    if (anchor && typeof anchor !== 'number')
      this.onFootnote('textContent' in anchor ? anchor.textContent || '' : anchor.toString());
  }

  async goTo(locator: ReaderLocator, highlight = false) {
    this.deselect();
    const target = locatorTarget(locator, this.source);
    const resolved = this.view.resolveNavigation(target);
    if (!resolved || resolved.index < 0 || !this.book.sections[resolved.index])
      throw new Error('无法定位原文');
    const doc = await this.book.sections[resolved.index].createDocument();
    resolved.anchor?.(doc);
    await this.view.goTo(target);
    if (highlight) {
      if (this.highlight) await this.view.deleteAnnotation({ value: this.highlight });
      this.highlight =
        this.source.format === 'epub'
          ? target
          : this.view.getCFI(resolved.index, resolved.anchor!(doc) as Range);
      await this.view.addAnnotation({ value: this.highlight });
    }
  }

  async goToChapter(id: number) {
    this.deselect();
    const chapter = this.source.chapters.find((item) => item.id === id);
    if (!chapter) throw new Error('摘录所属章节不存在');
    const target = this.source.format === 'txt' ? chapter.chapterId : chapter.href;
    const resolved = this.view.resolveNavigation(target);
    if (!resolved || resolved.index < 0) throw new Error('无法定位章节');
    await this.view.goTo(target);
  }

  get atStart() {
    return this.view?.renderer?.atStart ?? true;
  }

  get atEnd() {
    return this.view?.renderer?.atEnd ?? false;
  }

  next() {
    this.deselect();
    return this.view.next();
  }

  prev() {
    this.deselect();
    return this.view.prev();
  }

  deselect() {
    this.selected = undefined;
    this.view?.deselect();
    this.onSelection(null);
  }

  close() {
    this.disposed = true;
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.view?.close();
    this.view?.remove();
    this.book?.destroy?.();
    this.drawn.clear();
  }
}

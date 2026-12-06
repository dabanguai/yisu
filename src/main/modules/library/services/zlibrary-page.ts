// 使用原始脚本，避免构建工具的辅助函数进入网页隔离环境。
export const ZLIBRARY_PAGE_SCRIPT = String.raw`
new Promise((resolve) => {
  const canonical = value => (value || '').normalize('NFKC').replace(/[\p{P}\s]/gu, '').toLowerCase();
  const wanted = canonical(keyword);
  const visible = element => element.getClientRects().length > 0;
  const inspect = () => {
    if (location.pathname.startsWith('/book/')) {
      const downloads = [...document.querySelectorAll('a[href], button[data-href]')].filter(element => {
        const label = element.textContent + ' ' + (element.getAttribute('download') || '');
        const href = element.getAttribute('href') || element.getAttribute('data-href');
        return visible(element) && /epub/i.test(label + ' ' + href) &&
          (/download|下载|\/dl\/|\.epub(?:$|[?])/i.test(label + ' ' + href));
      });
      if (downloads.length === 1) return { kind: 'download', url: new URL(downloads[0].getAttribute('href') || downloads[0].getAttribute('data-href'), location.href).href };
      return null;
    }
    // 只选择书名及作者明确匹配的唯一候选，版本或格式不明确时保留页面供手动选择。
    const candidates = [...document.querySelectorAll('a[href*="/book/"]')].filter(visible).map(link => {
      const card = link.closest('z-bookcard, .book-item, .book-card, .resItem, article, tr') || link;
      const title = link.getAttribute('title') || link.textContent;
      const author = card.querySelector('[itemprop="author"], .author, .authors')?.textContent || card.getAttribute('author') || '';
      const format = card.getAttribute('extension') || card.querySelector('.property__file .property_value, .extension, .format')?.textContent || '';
      return { url: link.href, matches: canonical(title) === wanted || canonical(title + author) === wanted, format };
    }).filter(item => item.matches && (!item.format || /epub/i.test(item.format)));
    const urls = [...new Set(candidates.map(item => item.url))];
    if (urls.length === 1) return { kind: 'detail', url: urls[0] };
    if (!submitted) {
      const field = document.querySelector('input[name="q"]');
      if (field?.form && visible(field)) return { kind: 'search' };
    }
    return null;
  };
  const finish = () => {
    const action = inspect();
    if (!action) return;
    observer.disconnect();
    resolve(action);
  };
  const observer = new MutationObserver(finish);
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
  finish();
})`;

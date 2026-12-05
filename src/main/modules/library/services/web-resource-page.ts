export interface WebPageLink {
  url: string;
  text: string;
  context: string;
  nearbyUrls?: string[];
  followingText?: string;
  followingUrls?: string[];
}

export interface WebResourcePage {
  url: string;
  title: string;
  text: string;
  links: WebPageLink[];
  searchResults: WebPageLink[];
  requiresInteraction: boolean;
  emptySearch: boolean;
}

/** 网页脚本保留为原始文本，避免构建器注入主进程辅助函数。 */
export const RESOURCE_PAGE_SCRIPT = String.raw`(() => {
  const readText = (element) => {
    if (!element) return '';
    const copy = element.cloneNode(true);
    copy
      .querySelectorAll('script, style, noscript, template, [hidden], [aria-hidden="true"]')
      .forEach((node) => node.remove());
    copy
      .querySelectorAll('p, div, li, br, h1, h2, h3, section')
      .forEach((node) => node.append('\n'));
    return copy.textContent || '';
  };
  const root =
    document.querySelector('article') ||
    document.querySelector('.entry-content, .post-content') ||
    document.querySelector('main, #content') ||
    document.body;
  const text = readText(root);
  const pageText = readText(document.body);
  const readLink = (anchor) => {
    const parent = anchor.closest('p, li') || anchor.parentElement;
    return {
      url: anchor.href,
      text: readText(anchor).slice(0, 200),
      nearbyUrls: [...(parent?.querySelectorAll('a[href]') || [])].map(
        (link) => link.href,
      ),
      context: readText(parent).slice(0, 1200),
      followingText: readText(parent?.nextElementSibling || null).slice(0, 600),
      followingUrls: [
        ...(parent?.nextElementSibling?.querySelectorAll('a[href]') || []),
      ].map((link) => link.href),
    };
  };
  const challenge = [
    ...document.querySelectorAll('#b_captcha, .g-recaptcha, .h-captcha, .geetest_panel'),
  ].some((element) => element.getClientRects().length > 0);
  return {
    url: location.href,
    title: document.title.slice(0, 300),
    text: text.slice(0, 160000),
    links: [...root.querySelectorAll('a[href]')].slice(0, 800).map(readLink),
    searchResults: [
      ...document.querySelectorAll('#b_results .b_algo h2 a[href]'),
    ].map((anchor) => ({
      ...readLink(anchor),
      context: readText(anchor.closest('li')).slice(0, 1500),
    })),
    requiresInteraction:
      challenge ||
      /captcha|人机验证|安全验证|访问验证|登录|登入|sign in|log in/i.test(document.title) ||
      /\/(?:login|signin|passport|captcha|verify)(?:\/|\?|$)/i.test(location.href) ||
      /登录后(?:查看|阅读|下载)|请先登录|回复后(?:可见|查看)|付费后(?:查看|阅读|下载)/.test(pageText) ||
      (pageText.length < 1800 &&
        /请完成验证|请先验证|访问验证|验证码|验证您是真人|验证你是人类|verify you are human|checking your browser|access denied|403 forbidden/i.test(
          pageText,
        )),
    emptySearch: Boolean(document.querySelector('#b_results .b_no')),
  };
})();`;

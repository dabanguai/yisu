import type { WebResourceItem, WebResourceShare } from '../../../../interface/Library';
import type { WebResourcePage } from './web-resource-page';
import { Buffer } from 'node:buffer';
import { isIP } from 'node:net';

/** 外部网页只允许普通公网地址，不能进入应用文件和本机服务。 */
export function publicWebUrl(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port ||
      !host.includes('.') ||
      isIP(host) ||
      host.startsWith('[') ||
      /\.(?:localhost|local|internal|lan)$/.test(host)
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function searchResultUrl(value: string): string | null {
  const valid = publicWebUrl(value);
  if (!valid) return null;
  const url = new URL(valid);
  if (url.hostname === 'bing.com' || url.hostname.endsWith('.bing.com')) {
    const encoded = url.searchParams.get('u');
    if (url.pathname === '/ck/a' && encoded?.startsWith('a1')) {
      return publicWebUrl(Buffer.from(encoded.slice(2), 'base64url').toString('utf8'));
    }
    return null;
  }
  return valid;
}

/** 贴吧来源依赖验证或客户端，不作为可直接访问的资源入口。 */
export function resourcePageUrl(value: string): string | null {
  const valid = publicWebUrl(value);
  if (!valid) return null;
  const host = new URL(valid).hostname;
  return /^(?:.*\.)?tieba\.baidu\.com$|^wapp\.baidu\.com$/.test(host) ? null : valid;
}

function normalized(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\s]/gu, '');
}

export function matchesBook(keyword: string, value: string): boolean {
  const terms = keyword
    .replace(/\b(?:epub|pdf|mobi|azw3|txt)\b|电子书|在线下载|下载|网盘/gi, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const content = normalized(value);
  return terms.length > 0 && terms.every((term) => content.includes(normalized(term)));
}

export function shareProvider(value: string): string | null {
  const valid = publicWebUrl(value);
  if (!valid) return null;
  const url = new URL(valid);
  const host = url.hostname.replace(/^www\./, '');
  if (
    host === 'pan.baidu.com' &&
    (/^\/s\/[\w-]+/.test(url.pathname) ||
      (url.pathname === '/share/init' && Boolean(url.searchParams.get('surl'))))
  ) {
    return '百度网盘';
  }
  if (['aliyundrive.com', 'alipan.com'].includes(host) && /^\/s\/[\w-]+/.test(url.pathname))
    return '阿里云盘';
  if (host === 'pan.quark.cn' && /^\/s\/[\w-]+/.test(url.pathname)) return '夸克网盘';
  if (host === 'pan.xunlei.com' && /^\/s\/[\w-]+/.test(url.pathname)) return '迅雷云盘';
  if (
    host === 'cloud.189.cn' &&
    (/^\/t\/[\w-]+/.test(url.pathname) ||
      (url.pathname === '/web/share' && Boolean(url.searchParams.get('code'))))
  ) {
    return '天翼云盘';
  }
  if (host === '123pan.com' && /^\/s\/[\w-]+/.test(url.pathname)) return '123云盘';
  if (/(?:^|\.)lanzou[a-z]?\.com$/.test(host) && /^\/[a-z0-9]+/i.test(url.pathname))
    return '蓝奏云';
  return null;
}

/** 只返回能唯一确定的网盘提取码，解压密码不参与匹配。 */
function extractionCode(text: string): string {
  const codes = [
    ...new Set(
      [
        ...text.matchAll(
          /(?:提取[码碼]|访问[码碼]|访问密[码碼]|提取密[码碼]|(?<!解[压壓])密[码碼])\s*(?:[:：=]\s*)?([a-z0-9]{4,8})(?![a-z0-9])/gi,
        ),
      ].map((match) => match[1]),
    ),
  ];
  return codes.length === 1 ? codes[0] : '';
}

export function extractWebResource(page: WebResourcePage, keyword: string): WebResourceItem | null {
  const sourceUrl = resourcePageUrl(page.url);
  if (
    !sourceUrl ||
    page.requiresInteraction ||
    !matchesBook(keyword, `${page.title}\n${page.text.slice(0, 16000)}`)
  ) {
    return null;
  }
  const shares = new Map<string, WebResourceShare>();
  const candidates = [...page.links];
  for (const match of page.text.matchAll(/https?:\/\/[^\s<>"'，。；）】]+/g)) {
    candidates.push({
      url: match[0].replace(/[),.;!?]+$/g, ''),
      text: '',
      context: page.text.slice(match.index, match.index + 250),
    });
  }
  for (const link of candidates) {
    const provider = shareProvider(link.url);
    if (!provider) continue;
    const url = new URL(link.url);
    const embeddedCode = url.searchParams.get('pwd') || url.searchParams.get('password') || '';
    // 同一段中有多个分享链接时，只使用链接自带的提取码，避免配给其他书籍。
    const contextLinks = link.context.match(/https?:\/\/[^\s<>"'，。；）】]+/g) || [];
    let contextCode =
      new Set([...contextLinks, ...(link.nearbyUrls || [])].filter((entry) => shareProvider(entry)))
        .size <= 1
        ? extractionCode(link.context)
        : '';
    if (!contextCode && link.followingText) {
      const followingLinks = link.followingText.match(/https?:\/\/[^\s<>"'，。；）】]+/g) || [];
      const nearbyShares = new Set(
        [
          link.url,
          ...contextLinks,
          ...(link.nearbyUrls || []),
          ...followingLinks,
          ...(link.followingUrls || []),
        ].filter((entry) => shareProvider(entry)),
      );
      if (nearbyShares.size === 1) contextCode = extractionCode(link.followingText);
    }
    const code = /^[a-z0-9]{4,8}$/i.test(embeddedCode) ? embeddedCode : contextCode;
    const identity = `${url.hostname}${url.pathname}${url.searchParams.get('surl') || ''}${url.searchParams.get('code') || ''}`;
    const previous = shares.get(identity);
    if (previous) {
      if (!previous.code) previous.code = code;
      continue;
    }
    shares.set(identity, {
      url: url.href,
      provider,
      code,
      status: 'unverified',

      message: '已提取链接，文件待确认',
    });
  }
  if (shares.size === 1) {
    const share = [...shares.values()][0];
    if (!share.code) share.code = extractionCode(page.text);
  }
  if (!shares.size) return null;
  return {
    id: sourceUrl,
    title: page.title || keyword,
    sourceUrl,
    sourceName: new URL(sourceUrl).hostname,
    formats: [
      ...new Set(
        (
          `${page.title}\n${page.text.slice(0, 12000)}`.match(/\b(?:epub|pdf|mobi|azw3|txt)\b/gi) ||
          []
        ).map((format) => format.toUpperCase()),
      ),
    ],
    shares: [...shares.values()].slice(0, 8),
    message: '网盘内容与文件格式需在打开后确认',
  };
}

export function inspectShare(page: WebResourcePage): Pick<WebResourceShare, 'status' | 'message'> {
  if (
    page.text
      .split('\n')
      .some((line) =>
        /^(?:很?抱歉[，,]?\s*)?(?:分享已失效|链接已失效|分享不存在|该分享已被取消|分享的文件已被删除|分享的文件已经被取消|分享已取消|分享已过期)/.test(
          line.trim(),
        ),
      )
  ) {
    return { status: 'unavailable', message: '页面提示分享失效或已取消' };
  }
  if (
    page.requiresInteraction ||
    /\/(?:login|passport)(?:\/|\?|$)/i.test(page.url) ||
    /登录后查看|请先登录后查看/.test(page.text)
  ) {
    return { status: 'interaction', message: '需登录或验证，请打开网盘确认' };
  }
  if (!shareProvider(page.url) || !page.text.trim()) {
    return { status: 'unverified', message: '未能确认分享页，请手动查看' };
  }
  return { status: 'accessible', message: '分享页可访问，文件待确认' };
}

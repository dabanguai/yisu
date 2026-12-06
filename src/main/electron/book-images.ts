import * as fs from 'node:fs';
import * as path from 'node:path';
import { app, protocol, session } from 'electron';
import { BOOK_CONSTANT } from '../modules/book/constants/book.constant';

/** 本地提取封面与历史封面共用 local://img/cover 地址。 */
export function registerBookImages() {
  protocol.registerFileProtocol('local', (request, callback) => {
    try {
      const target = new URL(request.url);
      if (target.hostname !== 'img' || !target.pathname.startsWith('/cover/')) {
        callback({ error: -6 });
        return;
      }
      const name = decodeURIComponent(target.pathname.slice('/cover/'.length));
      if (!/^[a-f\d]{64}\.(?:jpe?g|png|gif|webp)$/i.test(name)) {
        callback({ error: -6 });
        return;
      }
      const extracted = path.join(BOOK_CONSTANT.COVER_SERVER_PATH, name);
      const legacy = path.join(app.getAppPath(), 'public', 'img', 'cover', name);
      callback({ path: fs.existsSync(extracted) ? extracted : legacy });
    } catch {
      callback({ error: -6 });
    }
  });

  // 豆瓣封面沿用小程序书单请求头，避免图片服务器将桌面图片请求拒绝为 418。
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://*.doubanio.com/*'] },
    (details, callback) => {
      const headers = details.requestHeaders;
      if (/^img\d+\.doubanio\.com$/.test(new URL(details.url).hostname)) {
        headers['User-Agent'] = 'MicroMessenger/';
        headers.Referer = 'https://servicewechat.com/wx2f9b06c1de1ccfca/91/page-frame.html';
      }
      callback({ requestHeaders: headers });
    },
  );
}

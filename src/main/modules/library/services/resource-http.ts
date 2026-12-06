import { Buffer } from 'node:buffer';
import { net } from 'electron';

const USER_AGENT = 'Yisu/0.0.1 (desktop EPUB reader; user-initiated requests)';

function resourceUrl(url: string, allowedHosts: string[]) {
  const target = new URL(url);
  if (
    target.protocol !== 'https:' ||
    target.username ||
    target.password ||
    target.port ||
    !allowedHosts.includes(target.hostname)
  ) {
    throw new Error('资源地址不属于允许的下载来源');
  }
  return target.href;
}

/** 书源请求沿用系统代理；每次跳转都检查来源后再继续。 */
export async function fetchResource(
  url: string,
  allowedHosts: string[],
  timeout = 30000,
  headers: Record<string, string> = {},
): Promise<Response> {
  const target = resourceUrl(url, allowedHosts);
  return new Promise((resolve, reject) => {
    // net.fetch 的 manual 模式无法返回跳转响应，需在请求的 redirect 事件中处理。
    const request = net.request({
      url: target,
      redirect: 'manual',
      // 显式 Referer 需保留完整路径，否则 Chromium 会在发出请求前阻止请求。
      referrerPolicy: headers.Referer ? 'unsafe-url' : undefined,
    });
    for (const [name, value] of Object.entries({ 'User-Agent': USER_AGENT, ...headers })) {
      request.setHeader(name, value);
    }
    let redirects = 0;
    let ended = false;
    let body: ReadableStreamDefaultController<Uint8Array> | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const networkError = () => new Error('资源服务连接失败或超时，请检查系统网络或代理设置后重试');
    const fail = (error: Error) => {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      body?.error(error);
      reject(error);
      request.abort();
    };
    timer = setTimeout(() => fail(networkError()), timeout);
    request.on('error', () => fail(networkError()));
    request.on('redirect', (_status, _method, redirectUrl) => {
      try {
        resourceUrl(redirectUrl, allowedHosts);
        if (++redirects > 5) throw new Error('资源地址跳转次数过多');
        request.followRedirect();
      } catch (error) {
        fail(error);
      }
    });
    request.on('response', (incoming) => {
      const status = incoming.statusCode;
      if (status < 200 || status >= 300) {
        fail(new Error(`资源服务暂不可用（${status}），请稍后重试`));
        return;
      }
      if ([204, 205].includes(status)) {
        ended = true;
        clearTimeout(timer);
        resolve(new Response(null, { status }));
        request.abort();
        return;
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        headers.set(name, Array.isArray(value) ? value.join(', ') : value);
      }
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          body = controller;
          incoming.on('end', () => {
            if (ended) return;
            ended = true;
            clearTimeout(timer);
            controller.close();
          });
          incoming.on('error', () => fail(networkError()));
          incoming.on('aborted', () => fail(networkError()));
          incoming.on('data', (chunk) => {
            if (!ended) controller.enqueue(new Uint8Array(chunk));
          });
        },
        cancel() {
          ended = true;
          clearTimeout(timer);
          request.abort();
        },
      });
      resolve(new Response(stream, { status, headers }));
    });
    request.end();
  });
}

export async function resourceJson(
  url: string,
  hosts: string[],
  headers: Record<string, string> = {},
): Promise<any> {
  const response = await fetchResource(url, hosts, 30000, headers);
  const reader = response.body?.getReader();
  if (!reader) throw new Error('资源服务返回空内容');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 5 * 1024 * 1024) throw new Error('资源服务返回内容过大');
      chunks.push(value);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data.error) throw new Error('资源查询失败，请稍后重试');
    return data;
  } finally {
    await reader.cancel();
  }
}

const { execFile } = require('node:child_process');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const quotaState = require('./ui/quota-state.js');

// 配置校验在主进程边界完成；适配器负责平台响应与统一额度格式之间的转换。
function validatePlatform(p) {
  if (!p || typeof p.name !== 'string' || !p.name.trim() || p.name.length > 80)
    throw new Error('平台名称须为 1～80 个字符');
  if (!['bailian', 'http'].includes(p.type)) throw new Error('未知平台类型');
  if (p.type === 'bailian') {
    if (typeof p.cliPath !== 'string' || /[\r\n]/.test(p.cliPath)) throw new Error('CLI 路径无效');
    if (typeof p.profile !== 'string' || !/^[\w-]*$/.test(p.profile)) throw new Error('Profile 只能包含字母、数字、下划线和横线');
    if (!['cn-beijing', 'ap-southeast-1'].includes(p.region)) throw new Error('请选择有效地域');
  } else {
    const url = new URL(p.url);
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)))
      throw new Error('额度接口须使用 HTTPS，本机接口可使用 HTTP');
    if (url.username || url.password) throw new Error('请通过请求头配置认证');
    if (typeof p.headers !== 'string') throw new Error('请求头须为 JSON 对象');
    const headers = JSON.parse(p.headers);
    if (!headers || Array.isArray(headers) || typeof headers !== 'object' || Object.values(headers).some(v => typeof v !== 'string'))
      throw new Error('请求头须为字符串键值组成的 JSON 对象');
    new Headers(headers);
  }
  return { ...p, name: p.name.trim() };
}

function normalizeRows(value) {
  if (!Array.isArray(value)) throw new Error('额度响应应为 JSON 数组，请检查平台接口格式');
  return value.map(row => {
    if (!row || typeof row.model !== 'string' || !row.model.trim()) throw new Error('额度记录缺少 model');
    for (const key of ['remaining', 'total']) {
      if (row[key] !== null && (typeof row[key] !== 'number' || !Number.isFinite(row[key]) || row[key] < 0))
        throw new Error(`模型 ${row.model} 的 ${key} 无效，未知值应为 null`);
    }
    if (row.expires != null && (typeof row.expires !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.expires) || Number.isNaN(Date.parse(row.expires))))
      throw new Error('expires 须为 YYYY-MM-DD 或 null');
    return {
      model: row.model, remaining: row.remaining, total: row.total,
      expires: row.expires ?? null,
      autoStop: typeof row.autoStop === 'boolean' ? row.autoStop : null,
      type: typeof row.type === 'string' ? row.type : '',
      unit: typeof row.unit === 'string' ? row.unit : 'Tokens',
    };
  });
}

function resolveCli(configured) {
  let file = configured.trim();
  if (!file) {
    try { file = require.resolve('bailian-cli'); } catch {}
  }
  if (!file) {
    const dirs = (process.env.PATH || '').split(path.delimiter);
    for (const dir of dirs) {
      for (const name of process.platform === 'win32' ? ['bl.exe', 'bl.cmd'] : ['bl']) {
        const candidate = path.join(dir, name);
        if (existsSync(candidate)) { file = candidate; break; }
      }
      if (file) break;
    }
  }
  if (!file || !existsSync(file)) throw new Error('未找到百炼 CLI。请安装 bailian-cli，或在平台设置选择 bl.exe / bl.cmd');
  // npm 的 Windows shim 通过包内入口运行，避免把可配置路径交给 shell。
  if (/\.cmd$/i.test(file)) {
    const root = path.join(path.dirname(file), 'node_modules', 'bailian-cli');
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
    const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin.bl || pkg.bin.bailian;
    file = path.resolve(root, bin);
  }
  if (/\.[cm]?js$/i.test(file))
    return { file: process.execPath, prefix: [file], env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', DO_NOT_TRACK: '1' } };
  return { file, prefix: [], env: { ...process.env, DO_NOT_TRACK: '1' } };
}

function runBailian(platform, login = false) {
  const cli = resolveCli(platform.cliPath);
  const args = [...cli.prefix];
  if (platform.profile) args.push('--config', platform.profile);
  args.push(...(login ? ['auth', 'login', '--console'] : ['usage', 'free', '--all', '--output', 'json']));
  // 控制台浏览器登录不接受地域参数；额度查询使用平台配置的地域。
  if (!login) args.push('--console-region', platform.region);
  return new Promise((resolve, reject) => {
    execFile(cli.file, args, { env: cli.env, windowsHide: true, timeout: login ? 300000 : 60000, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
      if (error) {
        reject(new Error(login ? '登录未完成或超时，请检查网络后点击“登录百炼控制台”重试；终端登录方式见项目说明中的内置 CLI 命令' : '百炼查询失败：请确认 CLI 版本、控制台登录、Profile、地域和网络，然后刷新'));
        return;
      }
      if (login) {
        try { if (JSON.parse(stdout)?.error) { reject(new Error('控制台登录失败，请检查 CLI 登录配置和网络')); return; } } catch {}
        resolve(null); return;
      }
      try { resolve(normalizeRows(JSON.parse(stdout))); }
      catch { reject(new Error('百炼 CLI 输出格式不符，请升级 CLI 并确认 usage free --all --output json 返回数组')); }
    });
  });
}

async function queryPlatform(p) {
  if (p.type === 'bailian') return runBailian(p);
  const response = await fetch(p.url, { headers: JSON.parse(p.headers), redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`额度接口请求失败（HTTP ${response.status}）`);
  return normalizeRows(await response.json());
}

module.exports = { validatePlatform, normalizeRows, quotaState, resolveCli, runBailian, queryPlatform };

const { app, BrowserWindow, ipcMain, dialog, safeStorage } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { validatePlatform, queryPlatform, runBailian } = require('./core.cjs');

app.setName('model-quota-desktop');
let platforms = [];
let win;
const busy = new Set();
const configPath = () => path.join(app.getPath('userData'), 'platforms.json');

function encode(p) {
  const { headers, ...rest } = p;
  if (!headers) return rest;
  if (headers !== '{}' && !safeStorage.isEncryptionAvailable()) throw new Error('系统凭据加密不可用，无法保存认证请求头');
  return { ...rest, encryptedHeaders: headers === '{}' ? null : safeStorage.encryptString(headers).toString('base64') };
}
async function save(next) {
  const data = JSON.stringify(next.map(encode), null, 2);
  await fs.mkdir(app.getPath('userData'), { recursive: true });
  await fs.writeFile(`${configPath()}.tmp`, data, 'utf8');
  await fs.rename(`${configPath()}.tmp`, configPath());
  platforms = next;
}
function publicPlatform(p) { const { headers, encryptedHeaders, ...rest } = p; return { ...rest, hasHeaders: !!headers && headers !== '{}' }; }
function selected(id) {
  const p = platforms.find(p => p.id === id);
  if (!p) throw new Error('平台不存在');
  return p;
}
function handle(name, fn) {
  ipcMain.handle(name, async (event, ...args) => {
    if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return { error: '无访问权限' };
    try { return { data: await fn(...args) }; }
    catch (error) { return { error: error.message }; }
  });
}
app.whenReady().then(async () => {
  try {
    const raw = JSON.parse(await fs.readFile(configPath(), 'utf8'));
    platforms = raw.map(p => validatePlatform({ ...p, headers: p.encryptedHeaders ? safeStorage.decryptString(Buffer.from(p.encryptedHeaders, 'base64')) : '{}' }));
  } catch (e) {
    if (e.code === 'ENOENT') await save([{ id: randomUUID(), name: '阿里云百炼', type: 'bailian', cliPath: '', profile: '', region: 'cn-beijing' }]);
    else { dialog.showErrorBox('平台配置读取失败', '配置文件或系统加密凭据无法读取。请备份并检查用户数据目录下的 platforms.json。'); app.quit(); return; }
  }
  win = new BrowserWindow({ width: 1180, height: 790, minWidth: 820, minHeight: 560, backgroundColor: '#f6f7fb', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  handle('platforms:list', () => platforms.map(publicPlatform));
  handle('platforms:save', async input => {
    const existing = input.id ? selected(input.id) : null;
    const p = validatePlatform({ ...input, headers: input.headers === '' ? existing?.headers || '{}' : input.headers, id: existing?.id || randomUUID() });
    await save(existing ? platforms.map(item => item.id === p.id ? p : item) : [...platforms, p]);
    return publicPlatform(p);
  });
  handle('platforms:delete', async id => { selected(id); await save(platforms.filter(p => p.id !== id)); });
  handle('platforms:query', async id => {
    if (busy.has(id)) throw new Error('该平台正在查询或登录');
    const p = selected(id);
    busy.add(id);
    try { return { rows: await queryPlatform(p), updatedAt: new Date().toISOString() }; }
    finally { busy.delete(id); }
  });
  handle('platforms:login', async id => {
    const p = selected(id);
    if (p.type !== 'bailian') throw new Error('此平台请通过请求头配置认证');
    if (busy.has(id)) throw new Error('该平台正在查询或登录');
    busy.add(id);
    try { await runBailian(p, true); }
    finally { busy.delete(id); }
  });
  handle('cli:pick', async () => {
    const result = await dialog.showOpenDialog(win, { properties: ['openFile'], title: '选择百炼 CLI（bl.exe / bl.cmd）' });
    return result.canceled ? null : result.filePaths[0];
  });
  await win.loadFile(path.join(__dirname, 'ui/index.html'));
});
app.on('window-all-closed', () => app.quit());

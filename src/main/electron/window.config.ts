/**
 * Electron窗口配置
 * 集中管理窗口配置，便于统一修改
 */
import { join } from 'node:path';
import { app, BrowserWindow } from 'electron';

/**
 * 创建并配置Electron浏览器窗口
 * @returns 配置好的BrowserWindow实例
 */
export function createMainWindow() {
  const win = new BrowserWindow({
    width: 1024,
    height: 768,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
    },
  });

  win.on('closed', () => {
    win.destroy();
  });

  return win;
}

/** 业务模块及 IPC 就绪后加载界面，避免首屏请求早于接口注册。 */
export async function loadMainWindow(win: BrowserWindow) {
  const isDev = !app.isPackaged;

  // 根据环境确定加载的URL
  const URL = isDev
    ? 'http://localhost:5173'
    : `file://${join(app.getAppPath(), 'dist/render/index.html')}`;

  await win.loadURL(URL);
  win.show();

  // 开发环境下，打开DevTools
  if (isDev) {
    win.webContents.openDevTools();
  }
}

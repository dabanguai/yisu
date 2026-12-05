/**
 * Electron主进程入口文件
 * 初始化Electron应用并启动NestJS微服务
 */
import type { MicroserviceOptions } from '@nestjs/microservices';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { ElectronIpcTransport } from '@doubleshot/nest-electron';
import { NestFactory } from '@nestjs/core';
import { app, BrowserWindow, dialog, protocol } from 'electron';
import { loadMainWindow } from './electron/window.config';
import { AppModule } from './modules/app/app.module';

// 在应用启动时设置环境变量路径
if (!app.isPackaged) {
  // 开发环境
  process.env.NODE_ENV = 'development';
} else {
  // 生产环境
  process.env.NODE_ENV = 'production';
  // 确保能加载到环境变量文件
  const appPath = app.getAppPath();
  const envPath = path.join(appPath, '.env.production');
  console.log('Checking for env file at:', envPath);
  // 替换原第24行开始的匿名异步函数为 IIFE（立即执行）
  (async () => {
    const envPath = path.join(appPath, '.env.production');
    console.log('Checking for env file at:', envPath);

    if (fs.existsSync(envPath)) {
      console.log('Loading env file from:', envPath);
      const dotenv = await import('dotenv');
      dotenv.config({ path: envPath });
    } else {
      console.log('Env file not found at:', envPath);
      // 如果在 appPath 中找不到，则尝试在上级目录中查找
      const fallbackEnvPath = path.join(path.dirname(appPath), '.env.production');
      console.log('Trying fallback path:', fallbackEnvPath);
      if (fs.existsSync(fallbackEnvPath)) {
        console.log('Loading env file from fallback path:', fallbackEnvPath);
        const dotenv = await import('dotenv');
        dotenv.config({ path: fallbackEnvPath });
      } else {
        console.log('Fallback env file not found either');
      }
    }
  })();

  // 打印一些关键的环境变量以验证是否加载成功
  console.log('DB_HOST:', process.env.DB_HOST);
  console.log('DB_USERNAME:', process.env.DB_USERNAME);
  console.log('DB_PASSWORD:', process.env.DB_PASSWORD ? '******' : 'not set');
}

process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true';

/**
 * 初始化Electron应用环境
 */
async function electronAppInit() {
  const isDev = !app.isPackaged;

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  if (isDev) {
    if (process.platform === 'win32') {
      process.on('message', (data) => {
        if (data === 'graceful-exit') app.quit();
      });
    } else {
      process.on('SIGTERM', () => {
        app.quit();
      });
    }
  }
  await app.whenReady();
  protocol.registerFileProtocol('local', (request, callback) => {
    try {
      const url = request.url.replace('local://', '');
      const appPath = app.getAppPath();
      const publicPath = path.join(appPath, 'public');

      const resolvedPath = path.resolve(publicPath, url);
      if (!resolvedPath.startsWith(publicPath)) {
        callback({ error: 403 });
        return;
      }

      callback({ path: resolvedPath });
    } catch (error) {
      callback({ error: error.message });
    }
  });
}

/**
 * 启动应用程序
 */
async function bootstrap() {
  try {
    await electronAppInit();

    const nestApp = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
      abortOnError: false,
      strategy: new ElectronIpcTransport('IpcTransport'),
    });

    await nestApp.listen();
    await loadMainWindow(BrowserWindow.getAllWindows()[0]);
  } catch (error) {
    console.log('Error during bootstrap:', error);
    const message =
      error instanceof AggregateError
        ? error.errors.map((cause: Error) => cause.message).join('\n')
        : error instanceof Error
          ? error.message
          : String(error);
    dialog.showErrorBox('Yisu 启动失败', message);
    app.quit();
  }
}

// 启动应用
bootstrap();

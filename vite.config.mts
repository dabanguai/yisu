import { join } from 'node:path';
import vue from '@vitejs/plugin-vue';
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers';
import Components from 'unplugin-vue-components/vite';
import { defineConfig } from 'vite';
import { VitePluginDoubleshot } from 'vite-plugin-doubleshot';

// https://vitejs.dev/config/
export default defineConfig({
  root: join(__dirname, 'src/render'),
  publicDir: join(__dirname, 'public'),
  plugins: [
    vue(),
    Components({
      resolvers: [ElementPlusResolver({ importStyle: 'css', useSource: false })],
    }),
    VitePluginDoubleshot({
      type: 'electron',
      main: 'dist/main/index.js',
      entry: 'src/main/index.ts',
      outDir: 'dist/main',
      external: ['electron'],
      electron: {
        build: {
          config: './electron-builder.config.js',
        },
        preload: {
          entry: 'src/preload/index.ts',
          outDir: 'dist/preload',
        },
        waitTimeout: 60000,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': join(__dirname, 'src'),
      '@render': join(__dirname, 'src/render'),
      '@assets': join(__dirname, 'src/render/assets'),
      '@main': join(__dirname, 'src/main'),
      '@api': join(__dirname, 'src/api'),
      '@preload': join(__dirname, 'src/preload'),
      // 添加这一行来重定向 electron 导入
    },
  },
  base: './',
  build: {
    outDir: join(__dirname, 'dist/render'),
    emptyOutDir: true,
    assetsDir: 'public',
    rollupOptions: {
      external: ['electron'],
    },
  },
  server: {
    port: 5173,
    strictPort: false, // 允许自动换端口
    host: true,
  },
});

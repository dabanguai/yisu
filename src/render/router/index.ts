import type { RouteRecordRaw } from 'vue-router';
import { createRouter, createWebHashHistory } from 'vue-router';

const routes: Array<RouteRecordRaw> = [
  {
    path: '/kindle/transfers',
    name: 'kindle-transfers',
    component: () => import('../views/KindleTransfers.vue'),
  },
  { path: '/book-lists', name: 'book-lists', component: () => import('../views/BookLists.vue') },
  { path: '/local-books', name: 'local-books', component: () => import('../views/LocalBooks.vue') },
  { path: '/kindle', name: 'kindle', component: () => import('../views/KindleImport.vue') },
  { path: '/setting', name: 'Settings', component: () => import('../views/Settings.vue') },
  { path: '/resources', name: 'resources', component: () => import('../views/Resources.vue') },
  {
    path: '/resources/kindle-email',
    name: 'kindle-email',
    component: () => import('../views/KindleEmail.vue'),
  },
  {
    path: '/inspirations/history',
    name: 'inspiration-history',
    component: () => import('../views/InspirationHistory.vue'),
  },
  {
    path: '/inspirations',
    name: 'inspirations',
    component: () => import('../views/Inspirations.vue'),
  },
  {
    path: '/',
    redirect: '/home', // 重定向到首页
  },
  {
    path: '/home',
    name: 'Home',
    component: () => import('../../render/views/Home.vue'),
  },
  {
    path: '/shelf/:shelf_id',
    name: 'bookshelf',
    component: () => import('../../render/views/bookshelf/index.vue'),
  },
  {
    path: '/reader/:bookId/:bookPath?',
    name: 'ReaderView',
    component: () => import('../../render/components/Reader.vue'),
    props: (route) => ({
      bookId: route.params.bookId,
      bookPath: route.params.bookPath,
      initialChapterId: route.query.chapter ? Number(route.query.chapter) : undefined,
      sourceEntryId: route.query.source ? Number(route.query.source) : undefined,
    }),
  },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

export default router;

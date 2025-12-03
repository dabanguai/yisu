import type { RouteRecordRaw } from 'vue-router';
import { createRouter, createWebHashHistory } from 'vue-router';

const routes: Array<RouteRecordRaw> = [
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
      initialChapterId: null,
    }),
  },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

export default router;

export interface MenuItem {
  index: string;
  title: string;
  icon?: string;
  route?: string;
  children?: MenuItem[];
}

export const menu: MenuItem[] = [
  {
    index: '1',
    title: '首页',
    icon: 'Home', // 添加图标
    route: '/home',
  },
  {
    index: '2',
    title: '书架',
    icon: 'Reading', // 添加图标
    route: '/shelf/all',
  },
  {
    index: 'resources',
    title: '找书',
    icon: 'Search',
    children: [
      { index: 'resource-search', title: '搜索资源', route: '/resources' },
      { index: 'book-lists', title: '书单推荐', route: '/book-lists' },
      { index: 'local-books', title: '本地书籍', route: '/local-books' },
    ],
  },
  {
    index: 'kindle',
    title: '导入Kindle',

    icon: 'Message',
    children: [
      { index: 'kindle-send', title: '书籍传输', route: '/kindle' },
      { index: 'kindle-transfers', title: '传输记录', route: '/kindle/transfers' },
    ],
  },
  {
    index: 'inspirations',
    title: '灵感小簿',
    icon: 'EditPen',
    children: [
      { index: 'inspiration-entries', title: '摘录与灵感', route: '/inspirations' },
      { index: 'inspiration-history', title: 'AI灵感生成记录', route: '/inspirations/history' },
    ],
  },
  {
    index: '3',
    title: '设置',
    icon: 'Setting', // 添加图标
    route: '/setting',
  },
];

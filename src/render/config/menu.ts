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
    route: '/resources',
  },
  { index: 'kindle', title: '导入Kindle', icon: 'Message', route: '/kindle' },
  { index: 'inspirations', title: '灵感小簿', icon: 'EditPen', route: '/inspirations' },
  {
    index: '3',
    title: '设置',
    icon: 'Setting', // 添加图标
    route: '/setting',
  },
];

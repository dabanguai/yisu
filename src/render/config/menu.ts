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
    children: [
      {
        index: '2-1',
        title: '书架1',
        route: '/shelf/1',
      },
      {
        index: '2-2',
        title: '书架2',
        route: '/shelf/2',
      },
    ],
  },
  {
    index: '3',
    title: '设置',
    icon: 'Setting', // 添加图标
    route: '/setting',
  },
];

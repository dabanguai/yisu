import type { CategoryNode } from '../../interface/Book';

// 将数据库查询结果转换为级联选择器所需格式
export function buildCategoryTree(categories: any[]): CategoryNode[] {
  // 先创建所有节点的映射
  const categoryMap = new Map<string, CategoryNode>();
  categories.forEach((cat) => {
    categoryMap.set(cat.id, {
      value: cat.id,
      label: cat.name,
      children: [],
    });
  });

  // 构建树形结构
  const tree: CategoryNode[] = [];
  categories.forEach((cat) => {
    const node = categoryMap.get(cat.id);
    if (cat.parentId === 0) {
      // 顶级分类
      tree.push(node);
    } else {
      // 子分类
      const parent = categoryMap.get(cat.parentId);
      if (parent) {
        parent.children.push(node);
      }
    }
  });
  return tree;
}

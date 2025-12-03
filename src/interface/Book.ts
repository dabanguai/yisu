export interface Book {
  id: string;
  name: string;
  author: string;
  cover: string;
  description: string;
  path: string;
}

/**
 * 添加书籍校验
 * 书名、作者、封面、描述、分类[书架]、内容
 */
export interface AddBookRuleForm {
  name: string;
  authorName: string;
  coverImg: string;
  description: string;
  category: string;
  filePath: string;
}

export interface CategoryNode {
  value: string;
  label: string;
  children?: CategoryNode[];
}

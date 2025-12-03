import type { Chapter } from '../../main/modules/book/services/bookParser.service';

export class BookVo {
  id: string;
  title: string;
  author: string;
  language: string;
  publisher: string;
  description: string;
  chapters?: Chapter[];
  coverPath: string;
  bookPath: string;
  fileHash: string;
}

export class BookDisplayVo {
  id: string;
  title: string;
  coverImg: string;
}

export class BookCategoryVo {
  id: number;
  name: string;
}

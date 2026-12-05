import type { BookPlacement, SaveCatalogItem } from '../../../../interface/Book';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BookEntity, CategoryEntity, ShelfEntity } from '../entities/book.entity';

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(ShelfEntity) private readonly shelves: Repository<ShelfEntity>,
    @InjectRepository(CategoryEntity) private readonly categories: Repository<CategoryEntity>,
    @InjectRepository(BookEntity) private readonly books: Repository<BookEntity>,
  ) {}

  listShelves() {
    return this.shelves.find({ where: { isDel: 0 }, order: { id: 'ASC' } });
  }

  async saveShelf(input: SaveCatalogItem) {
    const shelf = input.id
      ? await this.shelves.findOneBy({ id: input.id, isDel: 0 })
      : this.shelves.create();
    if (!shelf) throw new Error('书架不存在');
    shelf.name = input.name;
    return this.shelves.save(shelf);
  }

  async deleteShelf(id: number) {
    if (await this.books.countBy({ shelfId: id, isDel: 0 }))
      throw new Error('请先将书架中的书籍移至其他书架或未分配');
    await this.shelves.update({ id, isDel: 0 }, { isDel: 1 });
  }

  async saveCategory(input: SaveCatalogItem) {
    const category = input.id
      ? await this.categories.findOneBy({ id: input.id, isDel: 0 })
      : this.categories.create({ parentId: input.parentId || null });
    if (!category) throw new Error('分类不存在');
    // 分类路径存储编号；重命名保持书籍关联，已有分类不在此入口变更层级。
    if (
      !input.id &&
      input.parentId &&
      !(await this.categories.existsBy({ id: input.parentId, isDel: 0 }))
    ) {
      throw new Error('上级分类不存在');
    }
    category.name = input.name;
    return this.categories.save(category);
  }

  async deleteCategory(id: number) {
    if (await this.categories.existsBy({ parentId: id, isDel: 0 }))
      throw new Error('请先删除子分类');
    const books = await this.books.find({ where: { isDel: 0 }, select: ['category'] });
    if (books.some((book) => book.category.split('/').includes(String(id))))
      throw new Error('请先调整此分类下的书籍分类');
    await this.categories.update({ id, isDel: 0 }, { isDel: 1 });
  }

  async validatePlacement(shelfId: number, category: string) {
    if (shelfId && !(await this.shelves.existsBy({ id: shelfId, isDel: 0 })))
      throw new Error('书架不存在');
    if (!category || category === '其他') return;
    const categories = await this.categories.find({ where: { isDel: 0 } });
    let parentId = 0;
    for (const value of category.split('/')) {
      const node = categories.find((item) => item.id === Number(value));
      if (!node || (node.parentId || 0) !== parentId) throw new Error('分类路径无效');
      parentId = node.id;
    }
    if (categories.some((node) => node.parentId === parentId)) throw new Error('请选择末级分类');
  }

  async placeBook(input: BookPlacement) {
    await this.validatePlacement(input.shelfId, input.category);
    const result = await this.books.update(
      { id: input.bookId, isDel: 0 },
      {
        shelfId: input.shelfId,

        category: input.category || '其他',
      },
    );
    if (!result.affected) throw new Error('书籍不存在');
  }
}

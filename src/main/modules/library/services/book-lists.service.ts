import type { RecommendedBook } from '../../../../interface/Library';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PendingBookEntity } from '../entities/pending-book.entity';
import { resourceJson } from './resource-http';

@Injectable()
export class BookListsService {
  constructor(
    private readonly config: ConfigService,
    @InjectRepository(PendingBookEntity) private readonly pending: Repository<PendingBookEntity>,
  ) {}

  async lists() {
    const data = await this.request('/book/rank_list');
    if (!Array.isArray(data.selected_collections)) throw new Error('豆瓣书单返回格式发生变化');
    const collections = data.selected_collections.map((list) => ({
      id: list.id,
      name: list.name,
      total: list.total,
    }));
    const ids = (
      this.config.get<string>('DOUBAN_BOOK_COLLECTIONS') ||
      'book_fiction,book_nonfiction,book_latest'
    )
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
    if (ids.some((id) => !/^[\w-]{1,100}$/.test(id))) throw new Error('豆瓣书单配置包含无效编号');
    const extra = await Promise.all(
      [...new Set(ids)].map(async (id) => {
        const result = await this.request(`/subject_collection/${id}/items`, {
          count: '1',
          start: '0',
        });
        return { id, name: result.subject_collection.name, total: result.total };
      }),
    );
    return [...new Map([...collections, ...extra].map((list) => [list.id, list])).values()];
  }

  async books(id: string, page: number, pageSize: number) {
    const data = await this.request(`/subject_collection/${id}/items`, {
      start: String((page - 1) * pageSize),
      count: String(pageSize),
    });
    if (!Array.isArray(data.subject_collection_items)) throw new Error('豆瓣书目返回格式发生变化');
    const items: RecommendedBook[] = data.subject_collection_items.map((book) => {
      return {
        id: String(book.id),
        title: book.title,

        author: (book.card_subtitle || '').split(' / ')[0],
        cover: book.pic?.normal || book.cover_url || '',

        rating: book.rating?.value ?? null,
      };
    });
    return { items, total: data.total };
  }

  listPending() {
    return this.pending.find({ order: { title: 'ASC' } });
  }

  async addPending(books: RecommendedBook[]) {
    const unique = [...new Map(books.map((book) => [book.id, book])).values()];
    await this.pending.upsert(unique, ['id']);
  }

  async removePending(id: string) {
    await this.pending.delete(id);
  }

  private async request(endpoint: string, params: Record<string, string> = {}) {
    // 小程序书单接口的应用标识来自公开接口示例，可由本机配置覆盖。
    const apiKey = this.config.get<string>('DOUBAN_API_KEY') || '0ac44ae016490db2204ce0a042db2916';
    const data = await resourceJson(
      `https://frodo.douban.com/api/v2${endpoint}?${new URLSearchParams({ ...params, apiKey })}`,
      ['frodo.douban.com'],
      Object.fromEntries([
        ['User-Agent', 'MicroMessenger/'],
        ['Referer', 'https://servicewechat.com/wx2f9b06c1de1ccfca/91/page-frame.html'],
      ]),
    );
    if (data.code || data.msg) throw new Error('豆瓣书单暂不可用，请稍后重试或检查接口配置');
    return data;
  }
}

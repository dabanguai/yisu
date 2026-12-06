import type {
  ChatInspiration,
  GenerateInspiration,
  InspirationMessage,
  SaveInspirationReply,
} from '../../../../interface/Library';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InspirationConversationEntity } from '../entities/inspiration-conversation.entity';
import { InspirationEntity } from '../entities/inspiration.entity';
import { InspirationAiService } from './inspiration-ai.service';
import { InspirationService } from './inspiration.service';

@Injectable()
export class InspirationConversationService {
  private readonly active = new Set<number>();

  constructor(
    @InjectRepository(InspirationConversationEntity)
    private readonly conversations: Repository<InspirationConversationEntity>,
    private readonly ai: InspirationAiService,
    private readonly inspirations: InspirationService,
  ) {}

  async list(page: number) {
    const [items, total] = await this.conversations.findAndCount({
      select: ['id', 'title', 'kind', 'createdAt', 'updatedAt'],
      order: { updatedAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * 20,
      take: 20,
    });
    return { items: items.map((item) => this.toView(item)), total };
  }

  async get(id: number) {
    return this.toView(await this.find(id));
  }

  async generate(input: GenerateInspiration) {
    const result = await this.ai.generate(input);
    const labels = { writing: '写作构思', reading: '阅读探索', books: '推荐书单' };
    const conversation = await this.conversations.save(
      this.conversations.create({
        title: `${labels[input.kind]}：${result.items[0].title}`.slice(0, 255),
        kind: input.kind,
        messages: [
          { role: 'user', content: `请根据素材生成${labels[input.kind]}`, sources: result.sources },
          {
            role: 'assistant',
            content: result.items
              .map((item) =>
                [item.title, item.author, item.reason, ...item.outline].filter(Boolean).join('\n'),
              )
              .join('\n\n'),
          },
        ],
        result,
      }),
    );
    return { ...result, conversationId: conversation.id };
  }

  async chat(input: ChatInspiration) {
    const id = input.conversationId;
    if (id && this.active.has(id)) throw new Error('这段交流正在生成回复，请稍候');
    if (id) this.active.add(id);
    try {
      const conversation = id
        ? await this.find(id)
        : this.conversations.create({
            title: input.content.slice(0, 80),
            kind: 'chat',
            messages: [],
            result: null,
          });
      // 每轮素材保存快照，后续修改或删除小簿内容不会改变已有对话。
      const sources = input.entryIds.length ? await this.inspirations.selected(input.entryIds) : [];
      const messages: InspirationMessage[] = [
        ...conversation.messages,
        { role: 'user', content: input.content, ...(sources.length ? { sources } : {}) },
      ];
      const content = await this.ai.reply(messages);
      conversation.messages = [...messages, { role: 'assistant', content }];
      return this.toView(await this.conversations.save(conversation));
    } finally {
      if (id) this.active.delete(id);
    }
  }

  async saveReply(input: SaveInspirationReply) {
    const id = input.conversationId;
    if (this.active.has(id)) throw new Error('这段交流正在处理中，请稍候');
    this.active.add(id);
    try {
      return await this.conversations.manager.transaction(async (manager) => {
        const conversations = manager.getRepository(InspirationConversationEntity);
        const conversation = await conversations.findOneBy({ id });
        if (!conversation) throw new Error('交流记录不存在');
        const message = conversation.messages[input.messageIndex];
        if (message?.role !== 'assistant') throw new Error('请选择小粟的回复');
        if (message.savedEntryId) return this.toView(conversation);
        if (message.content.length > 10000)
          throw new Error('回复超过 10000 字，无法保存为独立灵感');
        const entries = manager.getRepository(InspirationEntity);
        // 灵感与回复标记一起提交，避免保存失败后出现错误标记或重复灵感。
        const entry = await entries.save(
          entries.create({
            kind: 'idea',
            title: input.title,
            content: message.content,

            note: '来自 AI 交流池',
            bookId: null,
            chapterId: null,
            excerptHash: null,
            locator: null,

            sourceEntryIds: null,
            bookTitle: '',
            author: '',

            chapterTitle: '',
          }),
        );
        message.savedEntryId = entry.id;
        return this.toView(await conversations.save(conversation));
      });
    } finally {
      this.active.delete(id);
    }
  }

  private async find(id: number) {
    const conversation = await this.conversations.findOneBy({ id });
    if (!conversation) throw new Error('交流记录不存在');
    return conversation;
  }

  private toView(conversation: InspirationConversationEntity) {
    return {
      ...conversation,
      createdAt: conversation.createdAt.toISOString(),
      updatedAt: conversation.updatedAt.toISOString(),
    };
  }
}

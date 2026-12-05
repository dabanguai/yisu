import type { ReaderLocator } from '../../../../interface/Reader';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'inspiration_entry' })
@Index('uq_inspiration_excerpt', ['bookId', 'chapterId', 'excerptHash'], { unique: true })
export class InspirationEntity {
  @Column({ type: 'simple-json', nullable: true })
  locator: ReaderLocator | null;

  @Column({ name: 'source_entry_ids', type: 'simple-json', nullable: true })
  sourceEntryIds: number[] | null;

  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 20 })
  kind: 'excerpt' | 'idea';

  @Column({ type: 'varchar', length: 255, default: '' })
  title: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'text' })
  note: string;

  @Column({ name: 'book_id', type: 'int', nullable: true })
  bookId: number | null;

  @Column({ name: 'chapter_id', type: 'int', nullable: true })
  chapterId: number | null;

  @Column({ name: 'excerpt_hash', type: 'char', length: 64, nullable: true })
  excerptHash: string | null;

  @Column({ name: 'book_title', type: 'varchar', length: 255, default: '' })
  bookTitle: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  author: string;

  @Column({ name: 'chapter_title', type: 'varchar', length: 255, default: '' })
  chapterTitle: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt: Date;
}

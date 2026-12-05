import type { ReaderLocator } from '../../../../interface/Reader';
import { Column, Entity, ForeignKey, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'book' })
class BookEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    name: 'book_hash_id',
    type: 'varchar',
    length: 255,
  })
  bookHashId: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 255,
  })
  title: string;

  @Column({
    name: 'category',
    type: 'varchar',
    length: 100,
  })
  category: string;

  @Column({
    name: 'shelf_id',
    type: 'int',
  })
  shelfId: number;

  @Column({
    name: 'author_name',
    type: 'varchar',
  })
  authorName: string;

  @Column({
    name: 'cover_img',
    type: 'varchar',
    length: 255,
  })
  coverImg: string;

  @Column({
    name: 'local_path',
    type: 'varchar',
    length: 500,
  })
  localPath: string;

  @Column({
    name: 'content',
    type: 'text',
  })
  content: string;

  @Column({
    name: 'created_at',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @Column({
    name: 'updated_at',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updatedAt: Date;

  @Column({
    name: 'is_del',
    type: 'tinyint',
    default: 0,
  })
  isDel: number;
}

@Entity({ name: 'book_mark' })
class BookMarkEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    name: 'book_id',
    type: 'varchar',
    length: 40,
  })
  bookId: string;

  @Column({
    name: 'progress_id',
    type: 'varchar',
    length: 40,
  })
  progressId: string;

  @Column({
    name: 'position',
    type: 'varchar',
    length: 100,
  })
  position: string;

  @Column({
    name: 'chapter',
    type: 'varchar',
    length: 255,
  })
  chapter: string;

  @Column({
    name: 'note',
    type: 'text',
  })
  note: string;

  @Column({
    name: 'color',
    type: 'varchar',
    length: 20,
  })
  color: string;

  @Column({
    name: 'created_at',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;
}

@Entity({ name: 'reading_progress' })
class ProgressEntity {
  @Column({ type: 'simple-json', nullable: true })
  locator: ReaderLocator | null;

  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    name: 'book_id',
    type: 'int',
  })
  bookId: number;

  @Column({
    name: 'user_id',
    type: 'varchar',
    length: 40,
  })
  userId: string;

  @Column({
    name: 'position_type',
    type: 'varchar',
    length: 20,
  })
  positionType: string;

  @Column({
    name: 'position_value',
    type: 'double',
  })
  positionValue: number;

  @Column({
    name: 'chapter_title',
    type: 'varchar',
    length: 255,
  })
  chapterTitle: string;

  @Column({
    name: 'progress',
    type: 'double',
  })
  progress: number;

  @Column({
    name: 'last_read',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  lastRead: Date;

  @Column({
    name: 'duration',
    type: 'int',
  })
  duration: number;
}

@Entity({ name: 'category' })
class CategoryEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    name: 'name',
    type: 'varchar',
    length: 100,
  })
  name: string;

  @Column({
    name: 'parent_id',
    type: 'int',
  })
  parentId: number;

  @Column({
    name: 'created_at',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @Column({
    name: 'is_del',
    type: 'tinyint',
    default: 0,
  })
  isDel: number;
}

@Entity({ name: 'bookshelf' })
class ShelfEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ name: 'is_del', type: 'tinyint', default: 0 })
  isDel: number;
}

@Entity({ name: 'book_chapter' })
class ChapterEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({
    name: 'book_id',
    type: 'int',
  })
  @ForeignKey(() => BookEntity)
  bookId: number;

  @Column({
    name: 'chapter_id',
    type: 'varchar',
    length: 100,
  })
  chapterId: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 255,
  })
  title: string;

  @Column({
    name: 'order_num',
    type: 'int',
  })
  orderNum: number;

  @Column({
    name: 'depth',
    type: 'int',
    default: 0,
  })
  depth: number;

  @Column({
    name: 'start_pos',
    type: 'int',
    default: 0,
  })
  startPos: number;

  @Column({
    name: 'end_pos',
    type: 'int',
    default: 0,
  })
  endPos: number;

  @Column({
    name: 'word_count',
    type: 'int',
    default: 0,
  })
  wordCount: number;

  @Column({
    name: 'content_path',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  contentPath: string;

  @Column({
    name: 'has_content',
    type: 'tinyint',
    default: 0,
  })
  hasContent: boolean;

  @Column({
    name: 'created_at',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @Column({
    name: 'updated_at',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updatedAt: Date;

  @ManyToOne(() => BookEntity)
  @JoinColumn({ name: 'book_id' })
  book: BookEntity;
}

export { BookEntity, BookMarkEntity, CategoryEntity, ChapterEntity, ProgressEntity, ShelfEntity };

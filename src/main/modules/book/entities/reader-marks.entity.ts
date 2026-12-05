import type { ReaderMark } from '../../../../interface/Reader';
import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'reader_marks' })
export class ReaderMarksEntity {
  @PrimaryColumn({ name: 'book_id', type: 'int' })
  bookId: number;

  @Column({ name: 'book_hash', type: 'char', length: 64 })
  bookHash: string;

  @Column({ type: 'simple-json' })
  marks: ReaderMark[];
}

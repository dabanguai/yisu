import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('pending_book')
export class PendingBookEntity {
  @PrimaryColumn({ type: 'varchar', length: 32 })
  id: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 500 })
  author: string;

  @Column({ type: 'varchar', length: 2048 })
  cover: string;

  @Column({ type: 'double', nullable: true })
  rating: number | null;
}

import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('kindle_transfer')
export class KindleTransferEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 254 })
  sender: string;

  @Column({ type: 'varchar', length: 254 })
  recipient: string;

  @Column({ type: 'simple-json' })
  files: { name: string; size: number }[];

  @Column({ type: 'varchar', length: 20 })
  status: 'submitted' | 'failed' | 'unconfirmed';

  @Column({ type: 'text' })
  error: string;

  @CreateDateColumn({ type: 'datetime', name: 'created_at' })
  createdAt: Date;
}

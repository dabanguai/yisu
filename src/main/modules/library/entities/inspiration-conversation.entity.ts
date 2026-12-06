import type {
  GenerationKind,
  GenerationResult,
  InspirationMessage,
} from '../../../../interface/Library';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'inspiration_conversation' })
export class InspirationConversationEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 20 })
  kind: GenerationKind | 'chat';

  @Column({ type: 'simple-json' })
  messages: InspirationMessage[];

  @Column({ type: 'simple-json', nullable: true })
  result: GenerationResult | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt: Date;
}

import { randomUUID } from 'node:crypto';
import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

export const MESSAGE_REACTIONS = ['👍', '❤️', '😂', '😮', '🙏'] as const;

export type MessageReactionEmoji = (typeof MESSAGE_REACTIONS)[number];

@Entity({ name: 'property_message_reactions' })
@Index(['messageId', 'userId'], { unique: true })
export class PropertyMessageReaction {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Index()
  @Column({ name: 'message_id', type: 'uuid' })
  messageId: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'text' })
  emoji: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @BeforeInsert()
  ensureId() {
    this.id ??= randomUUID();
  }
}

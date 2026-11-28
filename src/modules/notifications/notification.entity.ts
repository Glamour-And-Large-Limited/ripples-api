import { randomUUID } from 'node:crypto';
import {
  BeforeInsert,
  Column,
  Entity,
  Index,
  PrimaryColumn,
  Unique,
} from 'typeorm';

export const NOTIFICATION_CATEGORIES = [
  'inquiries',
  'inspections',
  'saved',
] as const;

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number];

@Entity({ name: 'user_notifications' })
@Unique(['userId', 'sourceKey'])
export class UserNotification {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Index()
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ type: 'text' })
  category: NotificationCategory;

  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'text' })
  href: string;

  @Column({ name: 'source_key', type: 'text' })
  sourceKey: string;

  @Column({ name: 'read_at', type: 'timestamptz', nullable: true })
  readAt: Date | null;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @BeforeInsert()
  ensureId() {
    this.id ??= randomUUID();
    this.createdAt ??= new Date();
  }
}

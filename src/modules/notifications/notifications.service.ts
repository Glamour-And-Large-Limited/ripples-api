import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { isUniqueViolation } from '../../utils/is-unique-violation.js';
import { PropertyConversationMessage } from '../engagements/conversation-message.entity.js';
import { PropertyConversation } from '../engagements/conversation.entity.js';
import { PropertyInquiry } from '../engagements/inquiry.entity.js';
import { PropertyInspection } from '../engagements/inspection.entity.js';
import { SavedProperty } from '../properties/saved-property.entity.js';
import { Property } from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import {
  UserNotification,
  type NotificationCategory,
} from './notification.entity.js';

export type NotificationResponse = {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: string;
};

type NotifyInput = {
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href: string;
  sourceKey: string;
  createdAt?: Date;
};

@Injectable()
export class NotificationsService implements OnModuleInit {
  constructor(
    @InjectRepository(UserNotification)
    private readonly notifications: Repository<UserNotification>,
    @InjectRepository(Property)
    private readonly properties: Repository<Property>,
    @InjectRepository(PropertyInquiry)
    private readonly inquiries: Repository<PropertyInquiry>,
    @InjectRepository(PropertyInspection)
    private readonly inspections: Repository<PropertyInspection>,
    @InjectRepository(PropertyConversation)
    private readonly conversations: Repository<PropertyConversation>,
    @InjectRepository(PropertyConversationMessage)
    private readonly messages: Repository<PropertyConversationMessage>,
    @InjectRepository(SavedProperty)
    private readonly saved: Repository<SavedProperty>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit() {
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS user_notifications (
        id uuid PRIMARY KEY,
        user_id uuid NOT NULL,
        category text NOT NULL,
        title text NOT NULL,
        body text NOT NULL,
        href text NOT NULL,
        source_key text NOT NULL,
        read_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (user_id, source_key)
      )
    `);
    await this.dataSource.query(`
      CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
      ON user_notifications (user_id, created_at DESC)
    `);
  }

  async notify(input: NotifyInput) {
    if (!input.userId) return;
    try {
      await this.notifications.save(
        this.notifications.create({
          userId: input.userId,
          category: input.category,
          title: input.title,
          body: input.body,
          href: input.href,
          sourceKey: input.sourceKey,
          createdAt: input.createdAt ?? new Date(),
          readAt: null,
        }),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }

  async list(userId: string): Promise<NotificationResponse[]> {
    await this.sync(userId);
    const rows = await this.notifications.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return rows.map(toNotificationResponse);
  }

  async markRead(userId: string, id: string) {
    const row = await this.notifications.findOneBy({ id, userId });
    if (!row) throw new NotFoundException('Notification not found');
    if (!row.readAt) {
      row.readAt = new Date();
      await this.notifications.save(row);
    }
    return toNotificationResponse(row);
  }

  async markAllRead(userId: string) {
    await this.notifications
      .createQueryBuilder()
      .update()
      .set({ readAt: () => 'now()' })
      .where('user_id = :userId', { userId })
      .andWhere('read_at IS NULL')
      .execute();
  }

  private async sync(userId: string) {
    const owned = await this.properties.find({
      where: { ownerUserId: userId },
      select: { id: true, title: true, slug: true, ownerUserId: true },
    });
    const ownedIds = owned.map((property) => property.id);
    const propertyById = new Map(owned.map((property) => [property.id, property]));

    const [incomingInquiries, ownedInspections, myInspections, saved, threads] =
      await Promise.all([
        ownedIds.length === 0
          ? Promise.resolve([])
          : this.inquiries.find({
              where: { propertyId: In(ownedIds) },
              order: { createdAt: 'DESC' },
              take: 30,
            }),
        ownedIds.length === 0
          ? Promise.resolve([])
          : this.inspections.find({
              where: { propertyId: In(ownedIds) },
              order: { createdAt: 'DESC' },
              take: 30,
            }),
        this.inspections.find({
          where: { userId, stage: In(['booked', 'declined']) },
          order: { updatedAt: 'DESC' },
          take: 30,
        }),
        this.saved.find({
          where: { userId },
          order: { createdAt: 'DESC' },
          take: 30,
        }),
        this.conversations.find({
          where: [
            { seekerUserId: userId },
            ...(ownedIds.length > 0 ? [{ propertyId: In(ownedIds) }] : []),
          ],
        }),
      ]);

    const missingPropertyIds = [
      ...myInspections.map((row) => row.propertyId),
      ...saved.map((row) => row.propertyId),
      ...threads.map((row) => row.propertyId),
    ].filter((id) => !propertyById.has(id));
    if (missingPropertyIds.length > 0) {
      const extra = await this.properties.find({
        where: { id: In([...new Set(missingPropertyIds)]) },
        select: { id: true, title: true, slug: true, ownerUserId: true },
      });
      for (const property of extra) propertyById.set(property.id, property);
    }

    const peopleIds = new Set<string>();
    for (const row of incomingInquiries) peopleIds.add(row.userId);
    for (const row of ownedInspections) peopleIds.add(row.userId);
    for (const thread of threads) peopleIds.add(thread.seekerUserId);
    const people = peopleIds.size
      ? await this.users.find({
          where: { id: In([...peopleIds]) },
          select: { id: true, name: true },
        })
      : [];
    const nameById = new Map(
      people.map((person) => [person.id, person.name?.trim() || 'Someone']),
    );

    for (const inquiry of incomingInquiries) {
      if (inquiry.userId === userId) continue;
      const property = propertyById.get(inquiry.propertyId);
      if (!property) continue;
      await this.notify({
        userId,
        category: 'inquiries',
        title: 'New inquiry',
        body: `${nameById.get(inquiry.userId) ?? 'Someone'} asked about ${property.title}.`,
        href: `/app/messages?property=${property.id}`,
        sourceKey: `inquiry:${inquiry.id}`,
        createdAt: inquiry.createdAt,
      });
    }

    for (const inspection of ownedInspections) {
      if (inspection.userId === userId) continue;
      const property = propertyById.get(inspection.propertyId);
      if (!property) continue;
      await this.notify({
        userId,
        category: 'inspections',
        title: 'Inspection requested',
        body: `${nameById.get(inspection.userId) ?? 'Someone'} requested an inspection for ${property.title}.`,
        href: '/app/partner?view=inspections',
        sourceKey: `inspection-request:${inspection.id}`,
        createdAt: inspection.createdAt,
      });
    }

    for (const inspection of myInspections) {
      const property = propertyById.get(inspection.propertyId);
      const title = property?.title ?? 'your listing';
      const when = `${inspection.date} at ${inspection.time}`;
      const confirmed = inspection.stage === 'booked';
      await this.notify({
        userId,
        category: 'inspections',
        title: confirmed ? 'Inspection confirmed' : 'Inspection declined',
        body: confirmed
          ? `Your inspection for ${title} is confirmed for ${when}.`
          : `Your inspection request for ${title} was declined.`,
        href: `/app/inspections/${property?.slug || inspection.propertyId}?from=notifications`,
        sourceKey: `inspection-${inspection.stage}:${inspection.id}`,
        createdAt: inspection.updatedAt,
      });
    }

    for (const item of saved) {
      const property = propertyById.get(item.propertyId);
      if (!property || property.ownerUserId === userId) continue;
      await this.notify({
        userId,
        category: 'saved',
        title: 'Property saved',
        body: `You saved ${property.title}.`,
        href: `/properties/${property.slug}`,
        sourceKey: `saved:${item.propertyId}`,
        createdAt: item.createdAt,
      });
    }

    if (threads.length === 0) return;
    const threadById = new Map(threads.map((thread) => [thread.id, thread]));
    const messages = await this.messages.find({
      where: { conversationId: In(threads.map((thread) => thread.id)) },
      order: { createdAt: 'ASC' },
    });
    const seenThread = new Set<string>();
    for (const message of messages) {
      const first = !seenThread.has(message.conversationId);
      seenThread.add(message.conversationId);
      if (first || message.senderUserId === userId) continue;
      const thread = threadById.get(message.conversationId);
      const property = thread ? propertyById.get(thread.propertyId) : undefined;
      if (!thread || !property) continue;
      const participant =
        thread.seekerUserId === userId || property.ownerUserId === userId;
      if (!participant) continue;
      await this.notify({
        userId,
        category: 'inquiries',
        title: 'New message',
        body: `${nameById.get(message.senderUserId) ?? 'Someone'} sent a message about ${property.title}.`,
        href: `/app/messages?property=${property.id}`,
        sourceKey: `message:${message.id}`,
        createdAt: message.createdAt,
      });
    }
  }
}

function toNotificationResponse(row: UserNotification): NotificationResponse {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    body: row.body,
    href: row.href,
    read: Boolean(row.readAt),
    createdAt: row.createdAt.toISOString(),
  };
}

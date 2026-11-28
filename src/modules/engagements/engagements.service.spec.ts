import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { MediaService } from '../media/media.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { Property } from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import { PropertyConversationMessage } from './conversation-message.entity.js';
import { PropertyMessageReaction } from './message-reaction.entity.js';
import { PropertyConversation } from './conversation.entity.js';
import { EngagementsService } from './engagements.service.js';
import { PropertyInquiry } from './inquiry.entity.js';
import { PropertyInspection } from './inspection.entity.js';
import { PropertyOffer } from './offer.entity.js';
import { PropertyRentalApplication } from './rental-application.entity.js';

const owned = {
  id: 'property-1',
  slug: 'lekki-terrace',
  title: 'Palm Estate Terrace',
  location: 'Lekki, Lagos',
  ownerUserId: 'owner-1',
};

describe('EngagementsService inbox', () => {
  it('returns submissions for listings the partner owns', async () => {
    const inquiry = {
      id: 'inquiry-1',
      userId: 'seeker-1',
      propertyId: owned.id,
      message: 'Is this still available?',
      createdAt: new Date('2026-11-20T10:00:00.000Z'),
      updatedAt: new Date('2026-11-20T10:00:00.000Z'),
    };
    const service = await createService({
      properties: { find: async () => [owned] },
      inquiries: { find: async () => [inquiry] },
      users: {
        find: async () => [
          { id: 'seeker-1', name: 'Ada Listing', email: 'ada@example.com' },
        ],
      },
    });

    const inbox = await service.inbox('owner-1');

    expect(inbox.inquiries).toEqual([
      expect.objectContaining({
        message: 'Is this still available?',
        property: expect.objectContaining({ slug: 'lekki-terrace' }),
        seeker: expect.objectContaining({ name: 'Ada Listing' }),
      }),
    ]);
    expect(inbox.offers).toEqual([]);
  });

  it('includes the property on the seeker inspection list', async () => {
    const service = await createService({
      inspections: {
        find: async () => [
          {
            id: 'inspection-1',
            userId: 'seeker-1',
            propertyId: owned.id,
            date: '2026-09-24',
            time: '10:00',
            notes: '',
            stage: 'awaiting-confirmation',
            protected: false,
            fee: 0,
            createdAt: new Date('2026-09-20T10:00:00.000Z'),
            updatedAt: new Date('2026-09-20T10:00:00.000Z'),
          },
        ],
      },
      properties: {
        find: async () => [{ ...owned, images: ['https://example.com/a.jpg'] }],
      },
    });

    const rows = await service.listInspections('seeker-1');

    expect(rows).toEqual([
      expect.objectContaining({
        stage: 'awaiting-confirmation',
        property: {
          id: owned.id,
          slug: 'lekki-terrace',
          title: 'Palm Estate Terrace',
          location: 'Lekki, Lagos',
          image: 'https://example.com/a.jpg',
        },
      }),
    ]);
  });

  it('rejects an inquiry on a listing the caller owns', async () => {
    const service = await createService({
      properties: {
        findOne: async () => ({ id: 'property-1', ownerUserId: 'owner-1' }),
      },
    });

    await expect(
      service.createInquiry('owner-1', {
        propertyId: 'property-1',
        message: 'Is this available?',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a second inquiry for the same listing', async () => {
    const service = await createService({
      properties: {
        findOne: async () => ({ id: 'property-1', ownerUserId: 'owner-1' }),
      },
      inquiries: {
        findOneBy: async () => ({
          id: 'inquiry-1',
          userId: 'seeker-1',
          propertyId: 'property-1',
        }),
      },
    });

    await expect(
      service.createInquiry('seeker-1', {
        propertyId: 'property-1',
        message: 'Following up again.',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an offer update for a listing the partner does not own', async () => {
    const service = await createService({
      offers: {
        findOneBy: async () => ({
          id: 'offer-1',
          propertyId: 'property-9',
          status: 'new',
        }),
      },
      properties: { findOne: async () => null },
    });

    await expect(
      service.updateOfferStatus('owner-1', 'offer-1', 'accepted'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a message on someone else’s conversation', async () => {
    const service = await createService({
      conversations: {
        findOneBy: async () => ({
          id: 'conversation-1',
          propertyId: 'property-1',
          seekerUserId: 'seeker-1',
        }),
      },
      properties: { findOne: async () => ({ id: 'property-1', ownerUserId: 'owner-1' }) },
    });

    await expect(
      service.addConversationMessage('other-user', 'conversation-1', 'Hello'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a reaction on someone else’s conversation', async () => {
    const service = await createService({
      conversations: {
        findOneBy: async () => ({
          id: 'conversation-1',
          propertyId: 'property-1',
          seekerUserId: 'seeker-1',
        }),
      },
      properties: {
        findOne: async () => ({ id: 'property-1', ownerUserId: 'owner-1' }),
      },
    });

    await expect(
      service.setMessageReaction(
        'other-user',
        'conversation-1',
        '11111111-1111-4111-8111-111111111111',
        '👍',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

async function createService(overrides: {
  properties?: Record<string, unknown>;
  inquiries?: Record<string, unknown>;
  inspections?: Record<string, unknown>;
  offers?: Record<string, unknown>;
  applications?: Record<string, unknown>;
  users?: Record<string, unknown>;
  conversations?: Record<string, unknown>;
  messages?: Record<string, unknown>;
  reactions?: Record<string, unknown>;
}) {
  const repository = (methods: Record<string, unknown> = {}) => ({
    find: async () => [],
    findOne: async () => null,
    findOneBy: async () => null,
    save: async (row: unknown) => row,
    count: async () => 0,
    ...methods,
  });
  const moduleRef = await Test.createTestingModule({
    providers: [
      EngagementsService,
      {
        provide: getRepositoryToken(PropertyInquiry),
        useValue: repository(overrides.inquiries),
      },
      {
        provide: getRepositoryToken(PropertyConversation),
        useValue: repository(overrides.conversations),
      },
      {
        provide: getRepositoryToken(PropertyConversationMessage),
        useValue: repository(overrides.messages),
      },
      {
        provide: getRepositoryToken(PropertyMessageReaction),
        useValue: repository(overrides.reactions),
      },
      {
        provide: getRepositoryToken(PropertyInspection),
        useValue: repository(overrides.inspections),
      },
      {
        provide: getRepositoryToken(PropertyOffer),
        useValue: repository(overrides.offers),
      },
      {
        provide: getRepositoryToken(PropertyRentalApplication),
        useValue: repository(overrides.applications),
      },
      {
        provide: getRepositoryToken(Property),
        useValue: repository(overrides.properties),
      },
      {
        provide: getRepositoryToken(User),
        useValue: repository(overrides.users),
      },
      {
        provide: DataSource,
        useValue: { query: async () => undefined },
      },
      {
        provide: MediaService,
        useValue: { readableUrl: async (value: string) => value },
      },
      {
        provide: NotificationsService,
        useValue: { notify: async () => undefined },
      },
    ],
  }).compile();
  return moduleRef.get(EngagementsService);
}

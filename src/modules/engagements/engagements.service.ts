import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { MediaService } from '../media/media.service.js';
import { formatPriceLabel } from '../properties/properties.service.js';
import { Property } from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import type { CreateInquiryDto } from './create-inquiry.dto.js';
import type { CreateInspectionDto } from './create-inspection.dto.js';
import type { CreateOfferDto } from './create-offer.dto.js';
import type { CreateRentalApplicationDto } from './create-rental-application.dto.js';
import { PropertyConversationMessage } from './conversation-message.entity.js';
import { PropertyConversation } from './conversation.entity.js';
import { PropertyInquiry } from './inquiry.entity.js';
import {
  PropertyInspection,
  type InspectionStage,
} from './inspection.entity.js';
import { PropertyOffer, type OfferStatus } from './offer.entity.js';
import {
  PropertyRentalApplication,
  type RentalApplicationStatus,
} from './rental-application.entity.js';

export type InquiryResponse = {
  id: string;
  propertyId: string;
  message: string;
  createdAt: string;
  updatedAt: string;
};

export type InspectionResponse = {
  id: string;
  propertyId: string;
  date: string;
  time: string;
  notes: string;
  stage: string;
  protected: boolean;
  fee: number;
  createdAt: string;
  updatedAt: string;
};

export type SeekerInspectionProperty = {
  id: string;
  slug: string;
  title: string;
  location: string;
  image: string | null;
};

export type SeekerInspection = InspectionResponse & {
  property: SeekerInspectionProperty;
};

export type OfferResponse = {
  id: string;
  propertyId: string;
  askingPrice: number;
  amount: number;
  conditions: string;
  message: string;
  status: string;
  submittedAt: string;
  updatedAt: string;
};

export type RentalApplicationResponse = {
  id: string;
  propertyId: string;
  fullName: string;
  phone: string;
  employmentStatus: string;
  moveInDate: string;
  occupants: number;
  message: string;
  documentNames: string[];
  status: string;
  submittedAt: string;
  updatedAt: string;
};

export type EngagementsSummary = {
  inquiries: InquiryResponse[];
  inspections: InspectionResponse[];
  offers: OfferResponse[];
  rentalApplications: RentalApplicationResponse[];
};

export type InboxProperty = {
  id: string;
  slug: string;
  title: string;
  location: string;
};

export type InboxSeeker = {
  id: string;
  name: string;
  email: string | null;
};

export type InboxInquiry = InquiryResponse & {
  property: InboxProperty;
  seeker: InboxSeeker;
};

export type InboxInspection = InspectionResponse & {
  property: InboxProperty;
  seeker: InboxSeeker;
};

export type InboxOffer = OfferResponse & {
  property: InboxProperty;
  seeker: InboxSeeker;
};

export type InboxRentalApplication = RentalApplicationResponse & {
  property: InboxProperty;
  seeker: InboxSeeker;
};

export type PartnerInbox = {
  inquiries: InboxInquiry[];
  inspections: InboxInspection[];
  offers: InboxOffer[];
  rentalApplications: InboxRentalApplication[];
};

export type ConversationMessage = {
  id: string;
  body: string;
  mine: boolean;
  createdAt: string;
};

export type ConversationThread = {
  id: string;
  property: {
    id: string;
    slug: string;
    title: string;
    location: string;
    image: string | null;
    purpose: string;
    priceLabel: string;
    paymentFrequency: string | null;
    verification: string;
    availability: string;
  };
  counterpart: {
    id: string;
    name: string;
    verified: boolean;
    listingCount: number | null;
  };
  lastMessage: string;
  updatedAt: string;
  messages: ConversationMessage[];
};

@Injectable()
export class EngagementsService implements OnModuleInit {
  constructor(
    @InjectRepository(PropertyInquiry)
    private readonly inquiries: Repository<PropertyInquiry>,
    @InjectRepository(PropertyInspection)
    private readonly inspections: Repository<PropertyInspection>,
    @InjectRepository(PropertyOffer)
    private readonly offers: Repository<PropertyOffer>,
    @InjectRepository(PropertyRentalApplication)
    private readonly applications: Repository<PropertyRentalApplication>,
    @InjectRepository(Property)
    private readonly properties: Repository<Property>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(PropertyConversation)
    private readonly conversations: Repository<PropertyConversation>,
    @InjectRepository(PropertyConversationMessage)
    private readonly conversationMessages: Repository<PropertyConversationMessage>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly media: MediaService,
  ) {}

  async onModuleInit() {
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS property_conversations (
        id uuid PRIMARY KEY,
        property_id text NOT NULL,
        seeker_user_id uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (property_id, seeker_user_id)
      )
    `);
    await this.dataSource.query(`
      CREATE INDEX IF NOT EXISTS idx_property_conversations_seeker
      ON property_conversations (seeker_user_id)
    `);
    await this.dataSource.query(`
      CREATE TABLE IF NOT EXISTS property_conversation_messages (
        id uuid PRIMARY KEY,
        conversation_id uuid NOT NULL REFERENCES property_conversations(id) ON DELETE CASCADE,
        sender_user_id uuid NOT NULL,
        body text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.dataSource.query(`
      CREATE INDEX IF NOT EXISTS idx_conversation_messages_conversation
      ON property_conversation_messages (conversation_id)
    `);
  }

  async createInquiry(
    userId: string,
    input: CreateInquiryDto,
  ): Promise<InquiryResponse> {
    await this.assertNotOwner(userId, input.propertyId);
    const existing = await this.inquiries.findOneBy({
      userId,
      propertyId: input.propertyId,
    });
    if (existing) {
      throw new ConflictException(
        'You already sent an inquiry for this listing.',
      );
    }
    const row = await this.inquiries.save(
      this.inquiries.create({
        userId,
        propertyId: input.propertyId,
        message: input.message,
      }),
    );
    await this.ensureConversation(input.propertyId, userId, input.message);
    return toInquiryResponse(row);
  }

  async listInquiries(userId: string): Promise<InquiryResponse[]> {
    const rows = await this.inquiries.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return rows.map(toInquiryResponse);
  }

  async upsertInspection(
    userId: string,
    input: CreateInspectionDto,
  ): Promise<InspectionResponse> {
    await this.assertNotOwner(userId, input.propertyId);
    const existing = await this.inspections.findOneBy({
      userId,
      propertyId: input.propertyId,
    });
    if (existing) {
      existing.date = input.date;
      existing.time = input.time;
      existing.notes = input.notes?.trim() ?? '';
      existing.protected = input.protected ?? existing.protected;
      existing.fee = input.fee ?? existing.fee;
      return toInspectionResponse(await this.inspections.save(existing));
    }

    const row = await this.inspections.save(
      this.inspections.create({
        userId,
        propertyId: input.propertyId,
        date: input.date,
        time: input.time,
        notes: input.notes?.trim() ?? '',
        stage: 'awaiting-confirmation',
        protected: input.protected ?? false,
        fee: input.fee ?? 0,
      }),
    );
    return toInspectionResponse(row);
  }

  async listInspections(userId: string): Promise<SeekerInspection[]> {
    const rows = await this.inspections.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    if (rows.length === 0) return [];

    const properties = await this.properties.find({
      where: { id: In(rows.map((row) => row.propertyId)) },
      select: {
        id: true,
        slug: true,
        title: true,
        location: true,
        images: true,
      },
    });
    const propertyById = new Map(
      properties.map((property) => [property.id, property]),
    );

    return Promise.all(
      rows.map(async (row) => {
        const property = propertyById.get(row.propertyId);
        return {
          ...toInspectionResponse(row),
          property: {
            ...toSeekerInspectionProperty(property, row.propertyId),
            image: await this.readableImage(property?.images[0]),
          },
        };
      }),
    );
  }

  async upsertOffer(
    userId: string,
    input: CreateOfferDto,
  ): Promise<OfferResponse> {
    await this.assertNotOwner(userId, input.propertyId);
    const existing = await this.offers.findOneBy({
      userId,
      propertyId: input.propertyId,
    });
    if (existing) {
      existing.askingPrice = input.askingPrice;
      existing.amount = input.amount;
      existing.conditions = input.conditions?.trim() ?? '';
      existing.message = input.message;
      return toOfferResponse(await this.offers.save(existing));
    }

    const row = await this.offers.save(
      this.offers.create({
        userId,
        propertyId: input.propertyId,
        askingPrice: input.askingPrice,
        amount: input.amount,
        conditions: input.conditions?.trim() ?? '',
        message: input.message,
        status: 'new',
      }),
    );
    return toOfferResponse(row);
  }

  async listOffers(userId: string): Promise<OfferResponse[]> {
    const rows = await this.offers.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return rows.map(toOfferResponse);
  }

  async upsertRentalApplication(
    userId: string,
    input: CreateRentalApplicationDto,
  ): Promise<RentalApplicationResponse> {
    await this.assertNotOwner(userId, input.propertyId);
    const existing = await this.applications.findOneBy({
      userId,
      propertyId: input.propertyId,
    });
    if (existing) {
      existing.fullName = input.fullName;
      existing.phone = input.phone;
      existing.employmentStatus = input.employmentStatus;
      existing.moveInDate = input.moveInDate;
      existing.occupants = input.occupants;
      existing.message = input.message?.trim() ?? '';
      existing.documentNames = input.documentNames ?? [];
      return toRentalApplicationResponse(await this.applications.save(existing));
    }

    const row = await this.applications.save(
      this.applications.create({
        userId,
        propertyId: input.propertyId,
        fullName: input.fullName,
        phone: input.phone,
        employmentStatus: input.employmentStatus,
        moveInDate: input.moveInDate,
        occupants: input.occupants,
        message: input.message?.trim() ?? '',
        documentNames: input.documentNames ?? [],
        status: 'submitted',
      }),
    );
    return toRentalApplicationResponse(row);
  }

  async listRentalApplications(
    userId: string,
  ): Promise<RentalApplicationResponse[]> {
    const rows = await this.applications.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return rows.map(toRentalApplicationResponse);
  }

  async inbox(ownerId: string): Promise<PartnerInbox> {
    const properties = await this.properties.find({
      where: { ownerUserId: ownerId },
      select: { id: true, slug: true, title: true, location: true },
    });
    if (properties.length === 0) {
      return {
        inquiries: [],
        inspections: [],
        offers: [],
        rentalApplications: [],
      };
    }

    const propertyIds = properties.map((property) => property.id);
    const where = { propertyId: In(propertyIds) };
    const [inquiries, inspections, offers, applications] = await Promise.all([
      this.inquiries.find({ where, order: { createdAt: 'DESC' } }),
      this.inspections.find({ where, order: { createdAt: 'DESC' } }),
      this.offers.find({ where, order: { createdAt: 'DESC' } }),
      this.applications.find({ where, order: { createdAt: 'DESC' } }),
    ]);
    const seekers = await this.seekersFor([
      ...inquiries,
      ...inspections,
      ...offers,
      ...applications,
    ]);
    const propertyById = new Map(
      properties.map((property) => [property.id, toInboxProperty(property)]),
    );

    return {
      inquiries: inquiries.map((row) => ({
        ...toInquiryResponse(row),
        property: propertyById.get(row.propertyId)!,
        seeker: seekers.get(row.userId)!,
      })),
      inspections: inspections.map((row) => ({
        ...toInspectionResponse(row),
        property: propertyById.get(row.propertyId)!,
        seeker: seekers.get(row.userId)!,
      })),
      offers: offers.map((row) => ({
        ...toOfferResponse(row),
        property: propertyById.get(row.propertyId)!,
        seeker: seekers.get(row.userId)!,
      })),
      rentalApplications: applications.map((row) => ({
        ...toRentalApplicationResponse(row),
        property: propertyById.get(row.propertyId)!,
        seeker: seekers.get(row.userId)!,
      })),
    };
  }

  async updateOfferStatus(
    ownerId: string,
    offerId: string,
    status: Extract<OfferStatus, 'accepted' | 'declined'>,
  ): Promise<InboxOffer> {
    const row = await this.offers.findOneBy({ id: offerId });
    if (!row) throw new NotFoundException('Offer not found');
    const property = await this.ownedProperty(ownerId, row.propertyId);
    if (row.status !== 'new' && row.status !== 'under-negotiation') {
      throw new BadRequestException('This offer can no longer be changed');
    }
    row.status = status;
    const saved = await this.offers.save(row);
    return {
      ...toOfferResponse(saved),
      property,
      seeker: await this.seeker(saved.userId),
    };
  }

  async updateInspectionStage(
    ownerId: string,
    inspectionId: string,
    stage: Extract<InspectionStage, 'booked' | 'declined'>,
  ): Promise<InboxInspection> {
    const row = await this.inspections.findOneBy({ id: inspectionId });
    if (!row) throw new NotFoundException('Inspection not found');
    const property = await this.ownedProperty(ownerId, row.propertyId);
    if (row.stage !== 'awaiting-confirmation') {
      throw new BadRequestException(
        'This inspection can no longer be changed',
      );
    }
    row.stage = stage;
    const saved = await this.inspections.save(row);
    return {
      ...toInspectionResponse(saved),
      property,
      seeker: await this.seeker(saved.userId),
    };
  }

  async updateRentalApplicationStatus(
    ownerId: string,
    applicationId: string,
    status: Extract<RentalApplicationStatus, 'approved' | 'declined'>,
  ): Promise<InboxRentalApplication> {
    const row = await this.applications.findOneBy({ id: applicationId });
    if (!row) throw new NotFoundException('Rental application not found');
    const property = await this.ownedProperty(ownerId, row.propertyId);
    if (row.status !== 'submitted' && row.status !== 'clarification-required') {
      throw new BadRequestException(
        'This rental application can no longer be changed',
      );
    }
    row.status = status;
    const saved = await this.applications.save(row);
    return {
      ...toRentalApplicationResponse(saved),
      property,
      seeker: await this.seeker(saved.userId),
    };
  }

  async summary(userId: string): Promise<EngagementsSummary> {
    const [inquiries, inspections, offers, rentalApplications] =
      await Promise.all([
        this.listInquiries(userId),
        this.listInspections(userId),
        this.listOffers(userId),
        this.listRentalApplications(userId),
      ]);
    return { inquiries, inspections, offers, rentalApplications };
  }

  async conversationsFor(userId: string): Promise<ConversationThread[]> {
    await this.backfillConversations(userId);
    const owned = await this.properties.find({
      where: { ownerUserId: userId },
      select: { id: true },
    });
    const ownedIds = owned.map((property) => property.id);
    const threads = await this.conversations.find({
      where: [
        { seekerUserId: userId },
        ...(ownedIds.length > 0 ? [{ propertyId: In(ownedIds) }] : []),
      ],
      order: { updatedAt: 'DESC' },
    });
    if (threads.length === 0) return [];

    const properties = await this.properties.find({
      where: { id: In(threads.map((thread) => thread.propertyId)) },
    });
    const propertyById = new Map(
      properties.map((property) => [property.id, property]),
    );
    const userIds = new Set<string>();
    for (const thread of threads) {
      userIds.add(thread.seekerUserId);
      const property = propertyById.get(thread.propertyId);
      if (property?.ownerUserId) userIds.add(property.ownerUserId);
    }
    const people = await this.users.find({
      where: { id: In([...userIds]) },
      select: { id: true, name: true },
    });
    const personById = new Map(people.map((person) => [person.id, person]));
    const listingCounts = new Map<string, number>();
    const messages = await this.conversationMessages.find({
      where: { conversationId: In(threads.map((thread) => thread.id)) },
      order: { createdAt: 'ASC' },
    });
    const messagesByConversation = new Map<
      string,
      PropertyConversationMessage[]
    >();
    for (const message of messages) {
      const current = messagesByConversation.get(message.conversationId) ?? [];
      current.push(message);
      messagesByConversation.set(message.conversationId, current);
    }

    const result: ConversationThread[] = [];
    for (const thread of threads) {
      const property = propertyById.get(thread.propertyId);
      if (!property) continue;
      const viewerIsSeeker = thread.seekerUserId === userId;
      const counterpartId = viewerIsSeeker
        ? property.ownerUserId
        : thread.seekerUserId;
      if (!counterpartId) continue;
      const counterpart = personById.get(counterpartId);
      let listingCount: number | null = null;
      if (viewerIsSeeker && property.ownerUserId) {
        const cached = listingCounts.get(property.ownerUserId);
        listingCount =
          cached ??
          (await this.properties.count({
            where: { ownerUserId: property.ownerUserId },
          }));
        listingCounts.set(property.ownerUserId, listingCount);
      }
      const threadMessages = messagesByConversation.get(thread.id) ?? [];
      const last = threadMessages.at(-1);
      result.push({
        id: thread.id,
        property: {
          id: property.id,
          slug: property.slug,
          title: property.title,
          location: property.location,
          image: await this.readableImage(property.images[0]),
          purpose: property.purpose,
          priceLabel: formatPriceLabel(property.price),
          paymentFrequency: property.paymentFrequency,
          verification: property.verification,
          availability: property.availability,
        },
        counterpart: {
          id: counterpartId,
          name: counterpart?.name?.trim() || (viewerIsSeeker ? 'Partner' : 'Seeker'),
          verified: viewerIsSeeker && property.partnerVerified,
          listingCount,
        },
        lastMessage: last?.body ?? '',
        updatedAt: (last?.createdAt ?? thread.updatedAt).toISOString(),
        messages: threadMessages.map((message) => ({
          id: message.id,
          body: message.body,
          mine: message.senderUserId === userId,
          createdAt: message.createdAt.toISOString(),
        })),
      });
    }
    return result;
  }

  async addConversationMessage(userId: string, conversationId: string, body: string) {
    const thread = await this.conversationForUser(userId, conversationId);
    const message = await this.conversationMessages.save(
      this.conversationMessages.create({
        conversationId: thread.id,
        senderUserId: userId,
        body: body.trim(),
      }),
    );
    thread.updatedAt = message.createdAt;
    await this.conversations.save(thread);
    return {
      id: message.id,
      body: message.body,
      mine: true,
      createdAt: message.createdAt.toISOString(),
    };
  }

  private async backfillConversations(userId: string) {
    const owned = await this.properties.find({
      where: { ownerUserId: userId },
      select: { id: true },
    });
    const ownedIds = owned.map((property) => property.id);
    const inquiries = await this.inquiries.find({
      where: [
        { userId },
        ...(ownedIds.length > 0 ? [{ propertyId: In(ownedIds) }] : []),
      ],
    });
    for (const inquiry of inquiries) {
      await this.ensureConversation(
        inquiry.propertyId,
        inquiry.userId,
        inquiry.message,
      );
    }
  }

  private async ensureConversation(
    propertyId: string,
    seekerUserId: string,
    firstMessage?: string,
  ) {
    let thread = await this.conversations.findOneBy({
      propertyId,
      seekerUserId,
    });
    if (!thread) {
      thread = await this.conversations.save(
        this.conversations.create({ propertyId, seekerUserId }),
      );
    }
    if (!firstMessage?.trim()) return thread;
    const existing = await this.conversationMessages.count({
      where: { conversationId: thread.id },
    });
    if (existing === 0) {
      await this.conversationMessages.save(
        this.conversationMessages.create({
          conversationId: thread.id,
          senderUserId: seekerUserId,
          body: firstMessage.trim(),
        }),
      );
    }
    return thread;
  }

  private async conversationForUser(userId: string, conversationId: string) {
    const thread = await this.conversations.findOneBy({ id: conversationId });
    if (!thread) throw new NotFoundException('Conversation not found');
    if (thread.seekerUserId === userId) return thread;
    const property = await this.properties.findOne({
      where: { id: thread.propertyId },
      select: { id: true, ownerUserId: true },
    });
    if (property?.ownerUserId !== userId) {
      throw new ForbiddenException('This conversation is not yours');
    }
    return thread;
  }

  private async assertNotOwner(userId: string, propertyId: string) {
    const property = await this.properties.findOne({
      where: { id: propertyId },
      select: { id: true, ownerUserId: true },
    });
    if (!property) throw new NotFoundException('Property not found');
    if (property.ownerUserId === userId) {
      throw new ForbiddenException('You cannot contact your own listing');
    }
  }

  private async ownedProperty(
    ownerId: string,
    propertyId: string,
  ): Promise<InboxProperty> {
    const property = await this.properties.findOne({
      where: { id: propertyId, ownerUserId: ownerId },
      select: { id: true, slug: true, title: true, location: true },
    });
    if (!property) {
      throw new ForbiddenException('This listing is not yours');
    }
    return toInboxProperty(property);
  }

  private async seekersFor(
    rows: Array<{ userId: string }>,
  ): Promise<Map<string, InboxSeeker>> {
    const ids = [...new Set(rows.map((row) => row.userId))];
    const users =
      ids.length === 0
        ? []
        : await this.users.find({
            where: { id: In(ids) },
            select: { id: true, name: true, email: true },
          });
    const byId = new Map(users.map((user) => [user.id, toInboxSeeker(user)]));
    return new Map(
      ids.map((id) => [id, byId.get(id) ?? { id, name: 'Seeker', email: null }]),
    );
  }

  private async readableImage(image?: string | null) {
    if (!image) return null;
    return this.media.readableUrl(image);
  }

  private async seeker(userId: string): Promise<InboxSeeker> {
    const seekers = await this.seekersFor([{ userId }]);
    return seekers.get(userId)!;
  }
}

function toSeekerInspectionProperty(
  property: Pick<Property, 'id' | 'slug' | 'title' | 'location' | 'images'> | undefined,
  propertyId: string,
): SeekerInspectionProperty {
  if (!property) {
    return {
      id: propertyId,
      slug: '',
      title: 'Property',
      location: '',
      image: null,
    };
  }
  return {
    id: property.id,
    slug: property.slug,
    title: property.title,
    location: property.location,
    image: property.images[0] ?? null,
  };
}

function toInboxProperty(property: Property): InboxProperty {
  return {
    id: property.id,
    slug: property.slug,
    title: property.title,
    location: property.location,
  };
}

function toInboxSeeker(user: Pick<User, 'id' | 'name' | 'email'>): InboxSeeker {
  return {
    id: user.id,
    name: user.name?.trim() || 'Seeker',
    email: user.email,
  };
}

function toInquiryResponse(row: PropertyInquiry): InquiryResponse {
  return {
    id: row.id,
    propertyId: row.propertyId,
    message: row.message,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toInspectionResponse(row: PropertyInspection): InspectionResponse {
  return {
    id: row.id,
    propertyId: row.propertyId,
    date: stringifyDate(row.date),
    time: row.time,
    notes: row.notes,
    stage: row.stage,
    protected: row.protected,
    fee: row.fee,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toOfferResponse(row: PropertyOffer): OfferResponse {
  return {
    id: row.id,
    propertyId: row.propertyId,
    askingPrice: row.askingPrice,
    amount: row.amount,
    conditions: row.conditions,
    message: row.message,
    status: row.status,
    submittedAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toRentalApplicationResponse(
  row: PropertyRentalApplication,
): RentalApplicationResponse {
  return {
    id: row.id,
    propertyId: row.propertyId,
    fullName: row.fullName,
    phone: row.phone,
    employmentStatus: row.employmentStatus,
    moveInDate: stringifyDate(row.moveInDate),
    occupants: row.occupants,
    message: row.message,
    documentNames: row.documentNames ?? [],
    status: row.status,
    submittedAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function stringifyDate(value: string | Date): string {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

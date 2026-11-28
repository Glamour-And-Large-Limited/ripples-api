import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Property } from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import type { CreateInquiryDto } from './create-inquiry.dto.js';
import type { CreateInspectionDto } from './create-inspection.dto.js';
import type { CreateOfferDto } from './create-offer.dto.js';
import type { CreateRentalApplicationDto } from './create-rental-application.dto.js';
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

@Injectable()
export class EngagementsService {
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
  ) {}

  async createInquiry(
    userId: string,
    input: CreateInquiryDto,
  ): Promise<InquiryResponse> {
    await this.assertNotOwner(userId, input.propertyId);
    const row = await this.inquiries.save(
      this.inquiries.create({
        userId,
        propertyId: input.propertyId,
        message: input.message,
      }),
    );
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

    return rows.map((row) => ({
      ...toInspectionResponse(row),
      property: toSeekerInspectionProperty(
        propertyById.get(row.propertyId),
        row.propertyId,
      ),
    }));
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

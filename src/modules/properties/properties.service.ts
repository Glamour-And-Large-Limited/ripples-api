import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { User } from '../users/user.entity.js';
import { isUniqueViolation } from '../../utils/is-unique-violation.js';
import { MediaService } from '../media/media.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { RegionsService } from '../regions/regions.service.js';
import { ownedImageKeys } from '../media/media-key.js';
import { CreateListingDto } from './create-listing.dto.js';
import { PropertyCatalogQueryDto } from './property-catalog.query.js';
import { PROPERTY_SEEDS, type PropertySeed } from './properties.seed.js';
import {
  Property,
  type ListingSubmission,
  type PropertyKind,
} from './property.entity.js';
import { SavedProperty } from './saved-property.entity.js';

export type PropertyResponse = {
  id: string;
  slug: string;
  title: string;
  location: string;
  area: string;
  purpose: Property['purpose'];
  kind: Property['kind'];
  subtype: string;
  price: number;
  priceLabel: string;
  paymentFrequency?: Property['paymentFrequency'];
  bedrooms?: number;
  bathrooms?: number;
  toilets?: number;
  floorArea: number;
  landArea?: number;
  parkingSpaces?: number;
  condition: string;
  furnishing: string;
  listingKind?: Property['listingKind'];
  yearBuilt?: number;
  images: string[];
  imageKeys?: string[];
  verification: Property['verification'];
  partnerVerified: boolean;
  availability: Property['availability'];
  postedAgo: string;
  createdAt?: string;
  postedBy?: string;
  updatedAt?: string;
  partner?: {
    id: string;
    name: string;
    verified: boolean;
    listingCount: number;
    avatar: string | null;
  };
  confirmedAgo?: string;
  titleDocument?: string;
  documentVerification?: Property['documentVerification'];
  description: string;
  negotiable: boolean;
  recommendedReason?: string;
  amenities?: string[];
  houseRules?: string[];
  considerations?: string[];
  additionalInformation?: string;
  terms?: ListingTerms;
};

export type ListingTerms = {
  paymentStructure?: string;
  possessionTerms?: string;
  occupancyStatus?: string;
  installmentPayment?: string;
  additionalCharges?: string;
  serviceCharge?: string;
  serviceChargeFrequency?: string;
  partnerFeePercentage?: string;
  legalFeePercentage?: string;
  cautionFee?: string;
  cautionFeeRefundable?: string;
  minimumLeasePeriod?: string;
  renewalTerms?: string;
  noticePeriod?: string;
  availableMoveIn?: string;
};

export type OwnedPropertyResponse = PropertyResponse & {
  partnerType?: Property['partnerType'];
  submission: ListingSubmission;
};

type Poster = {
  name: string;
  avatar: string | null;
};

@Injectable()
export class PropertiesService implements OnModuleInit {
  private readonly logger = new Logger(PropertiesService.name);

  constructor(
    @InjectRepository(Property)
    private readonly properties: Repository<Property>,
    @InjectRepository(SavedProperty)
    private readonly savedProperties: Repository<SavedProperty>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly media: MediaService,
    private readonly regions: RegionsService,
    private readonly notifications: NotificationsService,
  ) {}

  async onModuleInit() {
    const count = await this.properties.count();
    if (count > 0) {
      return;
    }

    await this.properties.save(
      PROPERTY_SEEDS.map((seed) => this.properties.create(toPropertyRow(seed))),
    );
    this.logger.log(`Seeded ${PROPERTY_SEEDS.length} properties`);
  }

  async findAll(
    query: PropertyCatalogQueryDto = {},
  ): Promise<PropertyResponse[]> {
    const places = await this.regions.namesFor(query.location);
    const rows = await this.catalogQuery(query, places).getMany();
    const names = await this.posterNames(rows);
    return Promise.all(
      rows.map((row) =>
        this.present(
          row,
          row.ownerUserId ? (names.get(row.ownerUserId) ?? null) : null,
        ),
      ),
    );
  }

  async partnerProfile(partnerId: string): Promise<{
    id: string;
    name: string;
    location: string | null;
    verified: boolean;
    listingCount: number;
    listings: PropertyResponse[];
  }> {
    const user = await this.users.findOne({
      where: { id: partnerId },
      select: { id: true, name: true, location: true, avatarKey: true },
    });
    if (!user) throw new NotFoundException('Partner not found');

    const rows = await this.properties.find({
      where: { ownerUserId: partnerId },
      order: { createdAt: 'DESC' },
    });
    if (rows.length === 0) throw new NotFoundException('Partner not found');

    const poster: Poster = {
      name: user.name,
      avatar: user.avatarKey
        ? await this.media.readableUrl(user.avatarKey)
        : null,
    };
    const listings = await Promise.all(
      rows.map((row) => this.present(row, poster, rows.length)),
    );
    return {
      id: user.id,
      name: user.name,
      location: user.location,
      verified: rows.some((row) => row.partnerVerified),
      listingCount: rows.length,
      listings,
    };
  }

  async findBySlug(slug: string): Promise<PropertyResponse> {
    const row = await this.properties.findOne({ where: { slug } });
    if (!row) throw new NotFoundException('Property not found');
    const names = await this.posterNames([row]);
    return this.present(
      row,
      row.ownerUserId ? (names.get(row.ownerUserId) ?? null) : null,
    );
  }

  async findOwnedBySlug(
    userId: string,
    slug: string,
  ): Promise<OwnedPropertyResponse> {
    const row = await this.properties.findOne({ where: { slug } });
    if (!row) throw new NotFoundException('Property not found');
    if (!row.ownerUserId || row.ownerUserId !== userId) {
      throw new ForbiddenException('You cannot edit this listing');
    }
    const names = await this.posterNames([row]);
    const presented = await this.present(
      row,
      row.ownerUserId ? (names.get(row.ownerUserId) ?? null) : null,
    );
    return {
      ...presented,
      ...optional('partnerType', row.partnerType),
      submission: row.submission ?? {},
    };
  }

  async listMine(userId: string): Promise<PropertyResponse[]> {
    const rows = await this.properties.find({
      where: { ownerUserId: userId },
      order: { createdAt: 'DESC' },
    });
    const posters = await this.posterNames(rows);
    return Promise.all(
      rows.map(async (row) => ({
        ...(await this.present(
          row,
          row.ownerUserId ? (posters.get(row.ownerUserId) ?? null) : null,
        )),
        createdAt: row.createdAt.toISOString(),
      })),
    );
  }

  async deleteListing(userId: string, slug: string): Promise<void> {
    const row = await this.properties.findOne({ where: { slug } });
    if (!row) throw new NotFoundException('Property not found');
    if (!row.ownerUserId || row.ownerUserId !== userId) {
      throw new ForbiddenException('You cannot delete this listing');
    }
    await this.savedProperties.delete({ propertyId: row.id });
    await this.properties.delete({ id: row.id });
  }

  async listSaved(userId: string): Promise<PropertyResponse[]> {
    const saved = await this.savedProperties.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    if (saved.length === 0) return [];

    const rows = await this.properties.findBy({
      id: In(saved.map((item) => item.propertyId)),
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const posters = await this.posterNames(rows);
    const responses = await Promise.all(
      saved.map(async (item) => {
        const property = byId.get(item.propertyId);
        if (!property) return null;
        return this.present(
          property,
          property.ownerUserId
            ? (posters.get(property.ownerUserId) ?? null)
            : null,
        );
      }),
    );
    return responses.filter((item): item is PropertyResponse => item !== null);
  }

  async save(userId: string, propertyId: string): Promise<PropertyResponse> {
    const property = await this.requireProperty(propertyId);
    const existing = await this.savedProperties.findOne({
      where: { userId, propertyId },
    });
    if (!existing) {
      try {
        await this.savedProperties.save(
          this.savedProperties.create({ userId, propertyId }),
        );
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
      }
      if (property.ownerUserId !== userId) {
        await this.notifications.notify({
          userId,
          category: 'saved',
          title: 'Property saved',
          body: `You saved ${property.title}.`,
          href: `/properties/${property.slug}`,
          sourceKey: `saved:${property.id}`,
        });
      }
    }
    return this.present(property);
  }

  async unsave(userId: string, propertyId: string): Promise<void> {
    await this.requireProperty(propertyId);
    await this.savedProperties.delete({ userId, propertyId });
  }

  async createListing(
    userId: string,
    input: CreateListingDto,
  ): Promise<PropertyResponse> {
    const slug = await this.allocateSlug(input.title);
    const saved = await this.properties.save(
      this.properties.create({
        ...listingColumns(input),
        slug,
        ownerUserId: userId,
        images: ownedImageKeys(userId, input.images ?? []),
        verification: 'pending',
        partnerVerified: false,
        postedAgo: 'Just now',
        documentVerification: input.ownershipDocument?.trim()
          ? 'pending'
          : null,
        sortOrder: 0,
      }),
    );
    return this.present(saved);
  }

  async updateListing(
    userId: string,
    slug: string,
    input: CreateListingDto,
  ): Promise<PropertyResponse> {
    const row = await this.properties.findOne({ where: { slug } });
    if (!row) throw new NotFoundException('Property not found');
    if (!row.ownerUserId || row.ownerUserId !== userId) {
      throw new ForbiddenException('You cannot update this listing');
    }

    const columns = listingColumns(input);
    if (input.images !== undefined) {
      columns.images = ownedImageKeys(userId, input.images);
    }
    const saved = await this.properties.save(
      this.properties.merge(row, columns),
    );
    return this.present(saved);
  }

  private catalogQuery(query: PropertyCatalogQueryDto, places: string[]) {
    const builder = this.properties
      .createQueryBuilder('property')
      .where('property.ownerUserId IS NOT NULL')
      .orderBy('property.createdAt', 'DESC');

    if (places.length > 0) {
      const params: Record<string, string> = {};
      const parts = places.map((place, index) => {
        const key = places.length === 1 ? 'location' : `location${index}`;
        params[key] = `%${place.replace(/[\\%_]/g, '\\$&')}%`;
        return `(property.location ILIKE :${key} ESCAPE '\\' OR property.area ILIKE :${key} ESCAPE '\\')`;
      });
      builder.andWhere(`(${parts.join(' OR ')})`, params);
    }
    if (query.kind) {
      builder.andWhere('property.kind = :kind', { kind: query.kind });
    }
    if (query.purpose) {
      builder.andWhere('property.purpose = :purpose', {
        purpose: query.purpose,
      });
    }
    if (query.minBedrooms != null) {
      builder.andWhere('property.bedrooms >= :minBedrooms', {
        minBedrooms: query.minBedrooms,
      });
    }
    if (query.minBathrooms != null) {
      builder.andWhere('property.bathrooms >= :minBathrooms', {
        minBathrooms: query.minBathrooms,
      });
    }
    if (query.minPrice != null) {
      builder.andWhere('property.price >= :minPrice', {
        minPrice: query.minPrice,
      });
    }
    if (query.maxPrice != null) {
      builder.andWhere('property.price <= :maxPrice', {
        maxPrice: query.maxPrice,
      });
    }
    if (query.verified) {
      builder.andWhere('property.verification = :verification', {
        verification: 'verified',
      });
    }

    return builder;
  }

  private async posterNames(rows: Property[]): Promise<Map<string, Poster>> {
    const ids = [
      ...new Set(
        rows.flatMap((row) => (row.ownerUserId ? [row.ownerUserId] : [])),
      ),
    ];
    if (ids.length === 0) return new Map();
    const users = await this.users.find({
      where: { id: In(ids) },
      select: { id: true, name: true, avatarKey: true },
    });
    const entries = await Promise.all(
      users.map(async (user) => {
        const avatar = user.avatarKey
          ? await this.media.readableUrl(user.avatarKey)
          : null;
        return [user.id, { name: user.name, avatar }] as const;
      }),
    );
    return new Map(entries);
  }

  private async present(
    row: Property,
    poster?: Poster | null,
    listingCount?: number,
  ): Promise<PropertyResponse> {
    const resolved =
      poster === undefined
        ? row.ownerUserId
          ? ((await this.posterNames([row])).get(row.ownerUserId) ?? null)
          : null
        : poster;
    const response = toPropertyResponse(row);
    const imageKeys = row.images.filter((image) =>
      image.startsWith('media/listings/'),
    );
    const count =
      listingCount ??
      (row.ownerUserId
        ? await this.properties.count({
            where: { ownerUserId: row.ownerUserId },
          })
        : 0);
    return {
      ...response,
      images: await Promise.all(
        row.images.map((image) => this.media.readableUrl(image)),
      ),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      ...(resolved?.name ? { postedBy: resolved.name } : {}),
      ...(row.ownerUserId
        ? {
            partner: {
              id: row.ownerUserId,
              name: resolved?.name?.trim() || 'Ripples partner',
              verified: row.partnerVerified,
              listingCount: count,
              avatar: resolved?.avatar ?? null,
            },
          }
        : {}),
      ...(imageKeys.length > 0 ? { imageKeys } : {}),
    };
  }

  private async allocateSlug(title: string): Promise<string> {
    const base = listingSlugBase(title);
    const suffix = randomBytes(3).toString('hex');
    let slug = `${base}-${suffix}`;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const existing = await this.properties.findOne({ where: { slug } });
      if (!existing) return slug;
      slug = `${slug}-${randomBytes(2).toString('hex')}`;
    }

    throw new ConflictException('Could not allocate a listing slug');
  }

  private async requireProperty(propertyId: string): Promise<Property> {
    const property = await this.properties.findOne({
      where: { id: propertyId },
    });
    if (!property) throw new NotFoundException('Property not found');
    return property;
  }
}

export function formatPriceLabel(price: number): string {
  return `₦${new Intl.NumberFormat('en-US').format(price)}`;
}

export function toPropertyResponse(property: Property): PropertyResponse {
  return {
    id: property.id,
    slug: property.slug,
    title: property.title,
    location: property.location,
    area: property.area,
    purpose: property.purpose,
    kind: property.kind,
    subtype: property.subtype,
    price: property.price,
    priceLabel: formatPriceLabel(property.price),
    ...optional('paymentFrequency', property.paymentFrequency),
    ...optional('bedrooms', property.bedrooms),
    ...optional('bathrooms', property.bathrooms),
    ...optional('toilets', property.toilets),
    floorArea: property.floorArea,
    ...optional('landArea', property.landArea),
    ...optional('parkingSpaces', property.parkingSpaces),
    condition: property.condition,
    furnishing:
      property.submission?.propertyDetails?.furnishingStatus?.trim() ||
      property.furnishing,
    ...optional('listingKind', property.listingKind),
    ...optional('yearBuilt', property.yearBuilt),
    images: property.images,
    verification: property.verification,
    partnerVerified: property.partnerVerified,
    availability: property.availability,
    postedAgo: property.postedAgo,
    ...optional('confirmedAgo', property.confirmedAgo),
    ...optional('titleDocument', property.titleDocument),
    ...optional('documentVerification', property.documentVerification),
    description: property.description,
    negotiable: property.negotiable,
    ...optional('recommendedReason', property.recommendedReason),
    ...optional('amenities', savedAmenityNames(property.submission)),
    ...optional('houseRules', savedHouseRules(property.submission)),
    ...optional('considerations', savedConsiderations(property.submission)),
    ...optional(
      'additionalInformation',
      savedAdditionalInformation(property.submission),
    ),
    ...optional('terms', savedListingTerms(property.submission)),
  };
}

function savedList(raw: string | undefined): string[] | undefined {
  if (!raw?.trim()) return undefined;
  const names = raw
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  return names.length > 0 ? names : undefined;
}

function savedAmenityNames(
  submission: Property['submission'],
): string[] | undefined {
  return savedList(submission?.amenities?.amenities);
}

function savedHouseRules(
  submission: Property['submission'],
): string[] | undefined {
  const rules = [submission?.availability, submission?.propertyDetails].flatMap(
    (section) => [
      ...(savedList(section?.propertyRules) ?? []),
      ...(savedList(section?.customRules) ?? []),
    ],
  );
  const unique = [...new Set(rules)];
  return unique.length > 0 ? unique : undefined;
}

function savedConsiderations(
  submission: Property['submission'],
): string[] | undefined {
  const items = [submission?.availability, submission?.propertyDetails].flatMap(
    (section) => savedList(section?.considerations) ?? [],
  );
  const unique = [...new Set(items)];
  return unique.length > 0 ? unique : undefined;
}

function savedAdditionalInformation(
  submission: Property['submission'],
): string | undefined {
  const note = [
    submission?.availability?.additionalInformation,
    submission?.propertyDetails?.additionalInformation,
  ].find((value) => value?.trim());
  return note?.trim() || undefined;
}

const listingTermKeys = [
  'paymentStructure',
  'possessionTerms',
  'occupancyStatus',
  'installmentPayment',
  'additionalCharges',
  'serviceCharge',
  'serviceChargeFrequency',
  'partnerFeePercentage',
  'legalFeePercentage',
  'cautionFee',
  'cautionFeeRefundable',
  'minimumLeasePeriod',
  'renewalTerms',
  'noticePeriod',
  'availableMoveIn',
] as const satisfies ReadonlyArray<keyof ListingTerms>;

function savedListingTerms(
  submission: Property['submission'],
): ListingTerms | undefined {
  const sections = [
    submission?.pricing,
    submission?.availability,
    submission?.propertyDetails,
  ];
  const terms: ListingTerms = {};
  for (const key of listingTermKeys) {
    const value = sections
      .map((section) => section?.[key]?.trim())
      .find((item) => item);
    if (value) terms[key] = value;
  }
  return Object.keys(terms).length > 0 ? terms : undefined;
}

const propertyKinds = {
  House: 'house',
  Apartment: 'apartment',
  Land: 'land',
  Commercial: 'commercial',
} as const satisfies Record<CreateListingDto['propertyType'], PropertyKind>;

export function listingSlugBase(title: string): string {
  const base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'listing';
}

function publicDocumentName(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith('media/')) return value;
  return value.split('/').pop() || value;
}

function listingColumns(input: CreateListingDto): Partial<Property> {
  const ownershipDocument = input.ownershipDocument?.trim() || null;
  return {
    title: input.title.trim(),
    location: [input.estateName, input.cityArea, input.state]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part))
      .join(', '),
    area: input.cityArea.trim(),
    purpose: input.purpose,
    kind: propertyKinds[input.propertyType],
    subtype: input.propertySubtype.trim(),
    price: input.askingPrice,
    bedrooms: input.bedrooms ?? null,
    bathrooms: input.bathrooms ?? null,
    floorArea: input.floorArea,
    condition: input.condition.trim(),
    furnishing:
      input.submission.propertyDetails?.furnishingStatus?.trim() ||
      'Not specified',
    description: input.description.trim(),
    negotiable: input.negotiable,
    availability:
      input.currentAvailability.trim().toLowerCase() === 'available now'
        ? 'available'
        : 'unavailable',
    titleDocument: publicDocumentName(ownershipDocument),
    listingKind: input.listingKind,
    partnerType: input.partnerType,
    submission: input.submission,
  };
}

function toPropertyRow(seed: PropertySeed): Partial<Property> {
  return {
    id: seed.id,
    slug: seed.slug,
    title: seed.title,
    location: seed.location,
    area: seed.area,
    purpose: seed.purpose,
    kind: seed.kind,
    subtype: seed.subtype,
    price: seed.price,
    paymentFrequency: seed.paymentFrequency ?? null,
    bedrooms: seed.bedrooms ?? null,
    bathrooms: seed.bathrooms ?? null,
    toilets: seed.toilets ?? null,
    floorArea: seed.floorArea,
    landArea: seed.landArea ?? null,
    parkingSpaces: seed.parkingSpaces ?? null,
    condition: seed.condition,
    furnishing: seed.furnishing,
    yearBuilt: seed.yearBuilt ?? null,
    images: seed.images,
    verification: seed.verification,
    partnerVerified: seed.partnerVerified,
    availability: seed.availability,
    postedAgo: seed.postedAgo,
    confirmedAgo: seed.confirmedAgo ?? null,
    titleDocument: seed.titleDocument ?? null,
    documentVerification: seed.documentVerification ?? null,
    description: seed.description,
    negotiable: seed.negotiable,
    recommendedReason: seed.recommendedReason ?? null,
    sortOrder: seed.sortOrder,
  };
}

function optional<Key extends string, Value>(
  key: Key,
  value: Value | null | undefined,
): Partial<Record<Key, Value>> {
  if (value === null || value === undefined) return {};
  return { [key]: value } as Partial<Record<Key, Value>>;
}

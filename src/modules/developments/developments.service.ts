import { randomBytes, randomUUID } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { MediaService } from '../media/media.service.js';
import { ownedDocumentKeys, ownedImageKeys } from '../media/media-key.js';
import {
  formatPriceLabel,
  listingSlugBase,
} from '../properties/properties.service.js';
import {
  Property,
  type AvailabilityStatus,
  type ListingSubmission,
  type PropertyKind,
} from '../properties/property.entity.js';
import { User } from '../users/user.entity.js';
import type { CreateDevelopmentDto } from './create-development.dto.js';
import { Development } from './development.entity.js';
import { DevelopmentUnit } from './development-unit.entity.js';
import { DevelopmentUnitType } from './development-unit-type.entity.js';

export type DevelopmentResponse = {
  slug: string;
  name: string;
  developer: string;
  developerAvatar: string;
  developerSummary: string;
  category: string;
  status: string;
  location: string;
  fromPrice: string;
  availableUnits: number;
  totalUnits: number;
  description: string;
  images: string[];
  amenities: string[];
  verification: 'pending' | 'verified' | 'unverified';
  postedAgo: string;
  expectedCompletion: string | null;
  documents: Array<{
    title: string;
    detail: string;
    status: 'Available' | 'Under review';
  }>;
  unitTypes: Array<{
    id: string;
    clientId: string;
    name: string;
    image: string;
    availableUnits: number;
    totalUnits: number;
    bedrooms: number;
    bathrooms: number;
    floorArea: string;
    price: string;
  }>;
  units: Array<{
    id: string;
    clientId: string;
    typeId: string;
    image: string;
    unitNumber: string;
    block: string;
    level: string;
    price: string;
    completionStatus: string;
    features: string[];
    propertySlug: string;
    propertyId: string;
    purpose: 'sale' | 'rent';
    availability: string;
  }>;
};

@Injectable()
export class DevelopmentsService {
  constructor(
    @InjectRepository(Development)
    private readonly developments: Repository<Development>,
    @InjectRepository(DevelopmentUnitType)
    private readonly unitTypes: Repository<DevelopmentUnitType>,
    @InjectRepository(DevelopmentUnit)
    private readonly units: Repository<DevelopmentUnit>,
    @InjectRepository(Property)
    private readonly properties: Repository<Property>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly media: MediaService,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    userId: string,
    input: CreateDevelopmentDto,
  ): Promise<DevelopmentResponse> {
    const images = ownedImageKeys(userId, input.images);
    const documents = (input.documents ?? []).map((document) => ({
      title: document.title.trim(),
      key: ownedDocumentKeys(userId, [document.key])[0],
    }));
    const ownership = ownedOwnership(userId, input.ownership);
    const types = input.unitTypes.map((type) => ({
      ...type,
      images: ownedImageKeys(userId, type.images),
      listingValues: stringRecord(type.listingValues),
    }));
    assertUnitLinks(types, input.units);

    const saved = await this.dataSource.transaction(async (manager) => {
      const developmentId = randomUUID();
      const slug = await allocateSlug(manager, input.name);
      const development = await manager.save(
        manager.create(Development, {
          id: developmentId,
          slug,
          ownerUserId: userId,
          name: input.name.trim(),
          developerName: input.developerName.trim(),
          developmentType: input.developmentType.trim(),
          status: input.status.trim(),
          expectedCompletion: input.expectedCompletion?.trim() || null,
          buildingCount: input.buildingCount ?? null,
          totalUnits: Math.max(input.totalUnits, input.units.length),
          country: input.country.trim(),
          state: input.state.trim(),
          city: input.city.trim(),
          streetAddress: input.streetAddress?.trim() || null,
          estateName: input.estateName?.trim() || null,
          overview: developmentOverview(input),
          images,
          documents,
          amenities: input.amenities.map((item) => item.trim()).filter(Boolean),
          ownership,
          verification: 'pending',
        }),
      );

      const typeIds = new Map<string, string>();
      const typeClientIds = new Map<string, string>();
      for (const type of types) {
        const id = randomUUID();
        typeIds.set(type.clientId, id);
        typeClientIds.set(id, type.clientId);
        await manager.save(
          manager.create(DevelopmentUnitType, {
            id,
            developmentId,
            name: type.name.trim(),
            propertyType: type.propertyType.trim(),
            quantity: type.quantity,
            bedrooms: type.bedrooms,
            bathrooms: type.bathrooms,
            floorArea: type.floorArea,
            furnishing: type.furnishing.trim() || 'Not specified',
            condition: type.condition.trim(),
            features: type.features.trim(),
            purpose: type.purpose,
            defaultPrice: type.defaultPrice,
            listingValues: type.listingValues,
            images: type.images,
          }),
        );
      }

      const location = developmentLocation(input);
      const titleDocument = publicDocumentName(ownership.titleDocument);
      const unitClientIds = new Map<string, string>();
      for (const unit of input.units) {
        const type = types.find(
          (item) => item.clientId === unit.unitTypeClientId,
        );
        if (!type) continue;
        const propertyId = randomUUID();
        const unitId = randomUUID();
        const propertySlug = await allocatePropertySlug(
          manager,
          `${type.name} ${unit.identifier}`,
        );
        const listingImages = type.images.length > 0 ? type.images : images;
        await manager.save(
          manager.create(Property, {
            id: propertyId,
            slug: propertySlug,
            ...unitListingColumns(input, type, unit, location),
            images: listingImages,
            ownerUserId: userId,
            developmentId,
            verification: 'pending',
            partnerVerified: false,
            postedAgo: 'Just now',
            titleDocument,
            documentVerification: titleDocument ? 'pending' : null,
            sortOrder: 0,
          }),
        );
        unitClientIds.set(unitId, unit.clientId);
        await manager.save(
          manager.create(DevelopmentUnit, {
            id: unitId,
            developmentId,
            unitTypeId: typeIds.get(type.clientId),
            propertyId,
            identifier: unit.identifier.trim(),
            price: unit.price,
            availability: unit.availability.trim(),
            completionStatus: unit.completionStatus.trim(),
            differences: unit.differences.trim(),
          }),
        );
      }

      return { development, typeClientIds, unitClientIds };
    });

    return this.present(saved.development, {
      types: saved.typeClientIds,
      units: saved.unitClientIds,
    });
  }

  async findBySlug(slug: string): Promise<DevelopmentResponse> {
    const development = await this.developments.findOne({ where: { slug } });
    if (!development) throw new NotFoundException('Development not found');
    return this.present(development);
  }

  private async present(
    development: Development,
    clientIds?: {
      types: Map<string, string>;
      units: Map<string, string>;
    },
  ): Promise<DevelopmentResponse> {
    const [types, units, properties, owner] = await Promise.all([
      this.unitTypes.find({
        where: { developmentId: development.id },
        order: { createdAt: 'ASC' },
      }),
      this.units.find({
        where: { developmentId: development.id },
        order: { createdAt: 'ASC' },
      }),
      this.properties.find({ where: { developmentId: development.id } }),
      this.users.findOne({
        where: { id: development.ownerUserId },
        select: { id: true, name: true, avatarKey: true },
      }),
    ]);
    const propertyById = new Map(properties.map((row) => [row.id, row]));
    const typeById = new Map(types.map((row) => [row.id, row]));
    const signed = async (keys: string[]) =>
      (
        await Promise.all(keys.map((key) => this.media.readableUrl(key)))
      ).filter(isDisplayableMediaUrl);
    const [images, avatar] = await Promise.all([
      signed(development.images),
      owner?.avatarKey ? this.media.readableUrl(owner.avatarKey) : '',
    ]);
    const typeImages = new Map<string, string[]>();
    await Promise.all(
      types.map(async (type) => {
        typeImages.set(type.id, await signed(type.images));
      }),
    );
    const location = developmentLocation(development);
    const priced = units.map((unit) => unit.price);
    const fromPrice = priced.length > 0 ? Math.min(...priced) : 0;
    return {
      slug: development.slug,
      name: development.name,
      developer: development.developerName || owner?.name || 'Developer',
      developerAvatar: isDisplayableMediaUrl(avatar) ? avatar : '',
      developerSummary:
        development.verification === 'verified'
          ? 'Verified developer'
          : 'Verification pending',
      category: development.developmentType
        .toLowerCase()
        .includes('development')
        ? development.developmentType
        : `${development.developmentType} development`,
      status: development.status,
      location,
      fromPrice: formatPriceLabel(fromPrice),
      availableUnits: units.filter(
        (unit) => availabilityFromLabel(unit.availability) === 'available',
      ).length,
      totalUnits: development.totalUnits,
      description: development.overview,
      images,
      amenities: development.amenities,
      verification: development.verification,
      postedAgo: 'Just now',
      expectedCompletion: development.expectedCompletion,
      documents: development.documents.map((document) => ({
        title: document.title,
        detail: 'Submitted for review',
        status: 'Under review' as const,
      })),
      unitTypes: types.map((type) => {
        const typeUnits = units.filter((unit) => unit.unitTypeId === type.id);
        const available = typeUnits.filter(
          (unit) => availabilityFromLabel(unit.availability) === 'available',
        ).length;
        return {
          id: type.id,
          clientId: clientIds?.types.get(type.id) ?? '',
          name: type.name,
          image: typeImages.get(type.id)?.[0] ?? images[0] ?? '',
          availableUnits: available,
          totalUnits: type.quantity,
          bedrooms: type.bedrooms,
          bathrooms: type.bathrooms,
          floorArea: `${type.floorArea} sqm`,
          price: formatPriceLabel(type.defaultPrice),
        };
      }),
      units: units.map((unit) => {
        const type = typeById.get(unit.unitTypeId);
        const property = propertyById.get(unit.propertyId);
        const image = typeImages.get(unit.unitTypeId)?.[0] ?? images[0] ?? '';
        const features = featureList(unit.differences, type?.features ?? '');
        return {
          id: unit.id,
          clientId: clientIds?.units.get(unit.id) ?? '',
          typeId: unit.unitTypeId,
          image,
          unitNumber: unit.identifier,
          block: development.estateName?.trim() || 'Development',
          level: unit.completionStatus || 'To be confirmed',
          price: formatPriceLabel(unit.price),
          completionStatus: unit.completionStatus || development.status,
          features,
          propertySlug: property?.slug ?? '',
          propertyId: unit.propertyId,
          purpose: type?.purpose ?? 'sale',
          availability:
            availabilityFromLabel(unit.availability) === 'available'
              ? 'Available'
              : unit.availability,
        };
      }),
    };
  }
}

function isDisplayableMediaUrl(value: string) {
  return (
    value.startsWith('/') ||
    value.startsWith('http://') ||
    value.startsWith('https://')
  );
}

function assertUnitLinks(
  types: CreateDevelopmentDto['unitTypes'],
  units: CreateDevelopmentDto['units'],
) {
  const typeIds = new Set<string>();
  for (const type of types) {
    if (typeIds.has(type.clientId)) {
      throw new UnprocessableEntityException(
        'Each unit type needs its own id.',
      );
    }
    typeIds.add(type.clientId);
  }
  const unitIds = new Set<string>();
  for (const unit of units) {
    if (unitIds.has(unit.clientId)) {
      throw new UnprocessableEntityException('Each unit needs its own id.');
    }
    unitIds.add(unit.clientId);
    if (!typeIds.has(unit.unitTypeClientId)) {
      throw new UnprocessableEntityException(
        'Every unit must belong to a unit type in this development.',
      );
    }
  }
}

function ownedOwnership(
  userId: string,
  ownership: Record<string, string>,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(ownership)) {
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('media/')) {
      ownedDocumentKeys(userId, [trimmed]);
    }
    next[key] = trimmed;
  }
  return next;
}

function stringRecord(value: Record<string, string>): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, item] of Object.entries(value ?? {})) {
    if (typeof item === 'string') next[key] = item;
  }
  return next;
}

export function developmentLocation(input: {
  streetAddress?: string | null;
  estateName?: string | null;
  city: string;
  state: string;
}): string {
  return [input.streetAddress, input.estateName, input.city, input.state]
    .map((part) => part?.trim())
    .filter((part): part is string => Boolean(part))
    .join(', ');
}

export function propertyKindFromType(propertyType: string): PropertyKind {
  const value = propertyType.trim().toLowerCase();
  if (value === 'apartment') return 'apartment';
  if (value === 'land') return 'land';
  if (value === 'commercial') return 'commercial';
  return 'house';
}

export function availabilityFromLabel(label: string): AvailabilityStatus {
  const value = label.trim().toLowerCase();
  if (value.startsWith('available')) return 'available';
  if (value === 'reserved') return 'reserved';
  if (value === 'sold') return 'sold';
  if (value === 'rented') return 'rented';
  if (value === 'under offer' || value === 'under-offer') return 'under-offer';
  return 'unavailable';
}

function developmentOverview(input: CreateDevelopmentDto): string {
  const type = input.developmentType.trim().toLowerCase();
  const status = input.status.trim().toLowerCase();
  const units = String(input.totalUnits);
  const blocks = input.buildingCount != null ? String(input.buildingCount) : '';
  return [
    `${input.name.trim()} is a${type ? ` ${type}` : ''} development${input.city.trim() ? ` in ${input.city.trim()}` : ''}.`,
    `It contains ${units} planned unit${units === '1' ? '' : 's'}.`,
    blocks
      ? `The project is arranged across ${blocks} building${blocks === '1' ? '' : 's'} or block${blocks === '1' ? '' : 's'}.`
      : '',
    status ? `Its current status is ${status}.` : '',
    input.expectedCompletion?.trim()
      ? `Expected completion is ${input.expectedCompletion.trim()}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function featureList(differences: string, features: string): string[] {
  const source = differences.trim() || features.trim();
  return source
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function publicDocumentName(value: string | undefined): string | null {
  if (!value?.startsWith('media/')) return null;
  return value.split('/').pop() || value;
}

function paymentFrequency(
  purpose: 'sale' | 'rent',
  values: Record<string, string>,
): 'month' | 'year' | null {
  if (purpose !== 'rent') return null;
  const value = values.paymentFrequency?.trim().toLowerCase() ?? '';
  if (value.startsWith('month')) return 'month';
  if (value.startsWith('year')) return 'year';
  return null;
}

function unitListingColumns(
  input: CreateDevelopmentDto,
  type: CreateDevelopmentDto['unitTypes'][number] & {
    listingValues: Record<string, string>;
  },
  unit: CreateDevelopmentDto['units'][number],
  location: string,
): Partial<Property> {
  const description = [
    `${type.name.trim()} in ${input.name.trim()}.`,
    developmentOverview(input),
    unit.differences.trim(),
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 5000);
  return {
    title: `${type.name.trim()} · Unit ${unit.identifier.trim()}`.slice(0, 160),
    location,
    area: input.city.trim(),
    purpose: type.purpose,
    kind: propertyKindFromType(type.propertyType),
    subtype: type.name.trim(),
    price: unit.price,
    paymentFrequency: paymentFrequency(type.purpose, type.listingValues),
    bedrooms: type.bedrooms,
    bathrooms: type.bathrooms,
    floorArea: type.floorArea,
    condition: type.condition.trim(),
    furnishing: type.furnishing.trim() || 'Not specified',
    description,
    negotiable: type.listingValues.priceNegotiable?.toLowerCase() === 'yes',
    availability: availabilityFromLabel(unit.availability),
    listingKind: 'unit',
    partnerType: 'developer',
    submission: listingSubmission(input, type, unit),
  };
}

function listingSubmission(
  input: CreateDevelopmentDto,
  type: CreateDevelopmentDto['unitTypes'][number] & {
    listingValues: Record<string, string>;
  },
  unit: CreateDevelopmentDto['units'][number],
): ListingSubmission {
  return {
    propertyDetails: type.listingValues,
    development: {
      name: input.name.trim(),
      unit: unit.identifier.trim(),
    },
  };
}

async function allocateSlug(
  manager: EntityManager,
  name: string,
): Promise<string> {
  const developments = manager.getRepository(Development);
  const base = listingSlugBase(name);
  let slug = `${base}-${randomBytes(3).toString('hex')}`;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existing = await developments.findOne({ where: { slug } });
    if (!existing) return slug;
    slug = `${slug}-${randomBytes(2).toString('hex')}`;
  }
  throw new ConflictException('Could not allocate a development slug');
}

async function allocatePropertySlug(
  manager: EntityManager,
  title: string,
): Promise<string> {
  const properties = manager.getRepository(Property);
  const base = listingSlugBase(title);
  let slug = `${base}-${randomBytes(3).toString('hex')}`;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existing = await properties.findOne({ where: { slug } });
    if (!existing) return slug;
    slug = `${slug}-${randomBytes(2).toString('hex')}`;
  }
  throw new ConflictException('Could not allocate a listing slug');
}

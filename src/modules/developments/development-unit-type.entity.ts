import { randomUUID } from 'node:crypto';
import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';
import type { ListingPurpose } from '../properties/property.entity.js';

@Entity({ name: 'development_unit_types' })
export class DevelopmentUnitType {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Index()
  @Column({ name: 'development_id', type: 'uuid' })
  developmentId: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ name: 'property_type', type: 'text' })
  propertyType: string;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ type: 'int' })
  bedrooms: number;

  @Column({ type: 'int' })
  bathrooms: number;

  @Column({ name: 'floor_area', type: 'int' })
  floorArea: number;

  @Column({ type: 'text' })
  furnishing: string;

  @Column({ type: 'text' })
  condition: string;

  @Column({ type: 'text' })
  features: string;

  @Column({ type: 'text' })
  purpose: ListingPurpose;

  @Column({ name: 'default_price', type: 'int' })
  defaultPrice: number;

  @Column({ name: 'listing_values', type: 'jsonb', default: {} })
  listingValues: Record<string, string>;

  @Column({ type: 'jsonb', default: [] })
  images: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @BeforeInsert()
  ensureId() {
    this.id ??= randomUUID();
  }
}

import { randomUUID } from 'node:crypto';
import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

export type DevelopmentDocument = {
  title: string;
  key: string;
};

@Entity({ name: 'developments' })
export class Development {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Index({ unique: true })
  @Column({ type: 'text' })
  slug: string;

  @Index()
  @Column({ name: 'owner_user_id', type: 'uuid' })
  ownerUserId: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ name: 'developer_name', type: 'text' })
  developerName: string;

  @Column({ name: 'development_type', type: 'text' })
  developmentType: string;

  @Column({ type: 'text' })
  status: string;

  @Column({ name: 'expected_completion', type: 'text', nullable: true })
  expectedCompletion: string | null;

  @Column({ name: 'building_count', type: 'int', nullable: true })
  buildingCount: number | null;

  @Column({ name: 'total_units', type: 'int' })
  totalUnits: number;

  @Column({ type: 'text' })
  country: string;

  @Column({ type: 'text' })
  state: string;

  @Column({ type: 'text' })
  city: string;

  @Column({ name: 'street_address', type: 'text', nullable: true })
  streetAddress: string | null;

  @Column({ name: 'estate_name', type: 'text', nullable: true })
  estateName: string | null;

  @Column({ type: 'text' })
  overview: string;

  @Column({ type: 'jsonb', default: [] })
  images: string[];

  @Column({ type: 'jsonb', default: [] })
  documents: DevelopmentDocument[];

  @Column({ type: 'jsonb', default: [] })
  amenities: string[];

  @Column({ type: 'jsonb', default: {} })
  ownership: Record<string, string>;

  @Column({ type: 'text', default: 'pending' })
  verification: 'pending' | 'verified' | 'unverified';

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @BeforeInsert()
  ensureId() {
    this.id ??= randomUUID();
  }
}

import { randomUUID } from 'node:crypto';
import {
  BeforeInsert,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

@Entity({ name: 'development_units' })
export class DevelopmentUnit {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Index()
  @Column({ name: 'development_id', type: 'uuid' })
  developmentId: string;

  @Index()
  @Column({ name: 'unit_type_id', type: 'uuid' })
  unitTypeId: string;

  @Index({ unique: true })
  @Column({ name: 'property_id', type: 'uuid' })
  propertyId: string;

  @Column({ type: 'text' })
  identifier: string;

  @Column({ type: 'int' })
  price: number;

  @Column({ type: 'text' })
  availability: string;

  @Column({ name: 'completion_status', type: 'text' })
  completionStatus: string;

  @Column({ type: 'text' })
  differences: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @BeforeInsert()
  ensureId() {
    this.id ??= randomUUID();
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class Developments1796100000000 implements MigrationInterface {
  name = 'Developments1796100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "developments" (
        "id" uuid NOT NULL,
        "slug" text NOT NULL,
        "owner_user_id" uuid NOT NULL,
        "name" text NOT NULL,
        "developer_name" text NOT NULL,
        "development_type" text NOT NULL,
        "status" text NOT NULL,
        "expected_completion" text,
        "building_count" integer,
        "total_units" integer NOT NULL,
        "country" text NOT NULL,
        "state" text NOT NULL,
        "city" text NOT NULL,
        "street_address" text,
        "estate_name" text,
        "overview" text NOT NULL,
        "images" jsonb NOT NULL DEFAULT '[]',
        "documents" jsonb NOT NULL DEFAULT '[]',
        "amenities" jsonb NOT NULL DEFAULT '[]',
        "ownership" jsonb NOT NULL DEFAULT '{}',
        "verification" text NOT NULL DEFAULT 'pending',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_developments" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_developments_slug" UNIQUE ("slug"),
        CONSTRAINT "FK_developments_owner" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_developments_owner" ON "developments" ("owner_user_id")`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "development_unit_types" (
        "id" uuid NOT NULL,
        "development_id" uuid NOT NULL,
        "name" text NOT NULL,
        "property_type" text NOT NULL,
        "quantity" integer NOT NULL,
        "bedrooms" integer NOT NULL,
        "bathrooms" integer NOT NULL,
        "floor_area" integer NOT NULL,
        "furnishing" text NOT NULL,
        "condition" text NOT NULL,
        "features" text NOT NULL,
        "purpose" text NOT NULL,
        "default_price" integer NOT NULL,
        "listing_values" jsonb NOT NULL DEFAULT '{}',
        "images" jsonb NOT NULL DEFAULT '[]',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_development_unit_types" PRIMARY KEY ("id"),
        CONSTRAINT "FK_development_unit_types_development" FOREIGN KEY ("development_id") REFERENCES "developments"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_development_unit_types_development" ON "development_unit_types" ("development_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "properties" ADD COLUMN IF NOT EXISTS "development_id" uuid`,
    );
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FK_properties_development'
        ) THEN
          ALTER TABLE "properties"
            ADD CONSTRAINT "FK_properties_development"
            FOREIGN KEY ("development_id") REFERENCES "developments"("id") ON DELETE SET NULL;
        END IF;
      END $$
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_properties_development_id" ON "properties" ("development_id")`,
    );
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "development_units" (
        "id" uuid NOT NULL,
        "development_id" uuid NOT NULL,
        "unit_type_id" uuid NOT NULL,
        "property_id" uuid NOT NULL,
        "identifier" text NOT NULL,
        "price" integer NOT NULL,
        "availability" text NOT NULL,
        "completion_status" text NOT NULL,
        "differences" text NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_development_units" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_development_units_property" UNIQUE ("property_id"),
        CONSTRAINT "FK_development_units_development" FOREIGN KEY ("development_id") REFERENCES "developments"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_development_units_type" FOREIGN KEY ("unit_type_id") REFERENCES "development_unit_types"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_development_units_property" FOREIGN KEY ("property_id") REFERENCES "properties"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_development_units_development" ON "development_units" ("development_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_development_units_type" ON "development_units" ("unit_type_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "development_units"`);
    await queryRunner.query(
      `ALTER TABLE "properties" DROP CONSTRAINT IF EXISTS "FK_properties_development"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_properties_development_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "properties" DROP COLUMN IF EXISTS "development_id"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "development_unit_types"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "developments"`);
  }
}

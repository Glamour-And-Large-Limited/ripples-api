import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema1795904468828 implements MigrationInterface {
  name = 'InitSchema1795904468828';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const existing: Array<{ existing: string | null }> =
      await queryRunner.query(`SELECT to_regclass('public.users') AS existing`);
    if (existing[0]?.existing) {
      await this.alignExisting(queryRunner);
      return;
    }

    await queryRunner.query(
      `CREATE TABLE "otp_challenges" ("id" uuid NOT NULL, "phone" text, "email" text, "channel" text NOT NULL DEFAULT 'phone', "purpose" text NOT NULL DEFAULT 'login', "user_id" uuid, "code_hash" text NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c34f21df6c8aa51229715452068" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "revoked_access_tokens" ("jti" uuid NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_340815421be58a8330570a1d6fb" PRIMARY KEY ("jti"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "amenities" ("id" uuid NOT NULL, "name" text NOT NULL, "slug" text NOT NULL, "icon" text NOT NULL, "category" text NOT NULL DEFAULT 'General', "sort_order" integer NOT NULL DEFAULT '0', "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c0777308847b3556086f2fb233e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_354812ca699d4ef13f87119f89" ON "amenities"  ("slug") `,
    );
    await queryRunner.query(
      `CREATE TABLE "property_conversations" ("id" uuid NOT NULL, "property_id" text NOT NULL, "seeker_user_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_35b76e53fa64c519e685bfa8bdc" UNIQUE ("property_id", "seeker_user_id"), CONSTRAINT "PK_c0065a28c5f61e5a946f0f6fd4d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_70cb26f37a7646eae6fb098b6b" ON "property_conversations"  ("property_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8ef3ae558bd24e49a398113936" ON "property_conversations"  ("seeker_user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "property_conversation_messages" ("id" uuid NOT NULL, "conversation_id" uuid NOT NULL, "sender_user_id" uuid NOT NULL, "body" text NOT NULL, "reply_to_message_id" uuid, "read_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2026c8aa2dc7ab6f4f9d2445a3b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_02108d3d63a7b926e4e17bf34c" ON "property_conversation_messages"  ("conversation_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9aa98981bf23ccc19b10f7701f" ON "property_conversation_messages"  ("sender_user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "property_inspections" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "property_id" text NOT NULL, "date" date NOT NULL, "time" text NOT NULL, "notes" text NOT NULL DEFAULT '', "stage" text NOT NULL DEFAULT 'awaiting-confirmation', "is_protected" boolean NOT NULL DEFAULT false, "fee" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_8d65bc839c76f66f945c559d1bf" UNIQUE ("user_id", "property_id"), CONSTRAINT "PK_de00d8876219e2a9f2d7b865ea7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7694b36d61d9cfe5b67167891e" ON "property_inspections"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_06154ce273f9b649b0b05a503e" ON "property_inspections"  ("property_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "property_inquiries" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "property_id" text NOT NULL, "message" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_d052c4539ced5a165c24072d0cf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4b7d1f2243f35da7a97940a960" ON "property_inquiries"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9a2e48010772d7f592b2484f6d" ON "property_inquiries"  ("property_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "property_message_reactions" ("id" uuid NOT NULL, "message_id" uuid NOT NULL, "user_id" uuid NOT NULL, "emoji" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_763e5d5b56ba4f42d9e33b4d4bc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b8c0cf9484f47e3074dd75a1a1" ON "property_message_reactions"  ("message_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_0462787c92b57b424e578b9490" ON "property_message_reactions"  ("message_id", "user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "property_offers" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "property_id" text NOT NULL, "asking_price" integer NOT NULL, "amount" integer NOT NULL, "conditions" text NOT NULL DEFAULT '', "message" text NOT NULL DEFAULT '', "status" text NOT NULL DEFAULT 'new', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_dae69a85fa861f54719ce5b93ec" UNIQUE ("user_id", "property_id"), CONSTRAINT "PK_f21ab7769967b3bfc7b9cebfbbf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bb4b68947d549b67dd6ae1d5d5" ON "property_offers"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bb4278f73df4cfb8b300e42cd5" ON "property_offers"  ("property_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "property_rental_applications" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "property_id" text NOT NULL, "full_name" text NOT NULL, "phone" text NOT NULL, "employment_status" text NOT NULL, "move_in_date" date NOT NULL, "occupants" integer NOT NULL DEFAULT '1', "message" text NOT NULL DEFAULT '', "document_names" jsonb NOT NULL DEFAULT '[]', "status" text NOT NULL DEFAULT 'submitted', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_ac66b700370e7ef6f2a5534f2f3" UNIQUE ("user_id", "property_id"), CONSTRAINT "PK_6628f38ce17a4e7694332ef3e94" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3fd952b7e6ba1692dfd64476f0" ON "property_rental_applications"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_482cd2815e7bcf1b0511696f66" ON "property_rental_applications"  ("property_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "notes" ("id" uuid NOT NULL, "title" text NOT NULL, "detail" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_af6206538ea96c4e77e9f400c3d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_notifications" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "category" text NOT NULL, "title" text NOT NULL, "body" text NOT NULL, "href" text NOT NULL, "source_key" text NOT NULL, "read_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_7a96c69684a702733c244d9b2df" UNIQUE ("user_id", "source_key"), CONSTRAINT "PK_569622b0fd6e6ab3661de985a2b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0916e1b2f06a900a62ffcb9f59" ON "user_notifications"  ("user_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "properties" ("id" uuid NOT NULL, "slug" text NOT NULL, "title" text NOT NULL, "location" text NOT NULL, "area" text NOT NULL, "purpose" text NOT NULL, "kind" text NOT NULL, "subtype" text NOT NULL, "price" integer NOT NULL, "payment_frequency" text, "bedrooms" integer, "bathrooms" integer, "toilets" integer, "floor_area" integer NOT NULL, "land_area" integer, "parking_spaces" integer, "condition" text NOT NULL, "furnishing" text NOT NULL, "year_built" integer, "images" jsonb NOT NULL DEFAULT '[]', "verification" text NOT NULL, "partner_verified" boolean NOT NULL DEFAULT false, "availability" text NOT NULL, "posted_ago" text NOT NULL, "confirmed_ago" text, "title_document" text, "document_verification" text, "description" text NOT NULL, "negotiable" boolean NOT NULL DEFAULT false, "recommended_reason" text, "owner_user_id" uuid, "listing_kind" text, "partner_type" text, "submission" jsonb, "sort_order" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2d83bfa0b9fcd45dee1785af44d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_089e10e6f1282e7b4bd0c58263" ON "properties"  ("slug") `,
    );
    await queryRunner.query(
      `CREATE TABLE "saved_properties" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "property_id" uuid NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_0297844fff2887d678839ae6d92" UNIQUE ("user_id", "property_id"), CONSTRAINT "PK_a2464e260f954bc376bd0d17ae9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fa159efc74565d76f573c13bac" ON "saved_properties"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3ee2fe01621de23dea02039762" ON "saved_properties"  ("property_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "countries" ("id" uuid NOT NULL, "source_id" integer NOT NULL, "name" text NOT NULL, "iso2" character(2) NOT NULL, "iso3" character(3) NOT NULL, "phone_code" text, "currency" text, "capital" text, "region" text, "subregion" text, "emoji" text, "latitude" double precision, "longitude" double precision, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_b2d7006793e8697ab3ae2deff18" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_9059c31ef3661bff6e66e5e3f5" ON "countries"  ("source_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_9706e3c52695ce44a202f24c26" ON "countries"  ("iso2") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_b29f9172f8b660e7834000c424" ON "countries"  ("iso3") `,
    );
    await queryRunner.query(
      `CREATE TABLE "states" ("id" uuid NOT NULL, "source_id" integer NOT NULL, "country_id" uuid NOT NULL, "name" text NOT NULL, "iso2" text, "type" text, "latitude" double precision, "longitude" double precision, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_09ab30ca0975c02656483265f4f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_4833f8de79294fba5ef9d2fd9a" ON "states"  ("source_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f3bbd0bc19bb6d8a887add0846" ON "states"  ("country_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cities" ("id" uuid NOT NULL, "source_id" integer NOT NULL, "state_id" uuid NOT NULL, "country_id" uuid NOT NULL, "name" text NOT NULL, "latitude" double precision, "longitude" double precision, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4762ffb6e5d198cfec5606bc11e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_33966c7a32e22753a7d88ecad9" ON "cities"  ("source_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1229b56aa12cae674b824fccd1" ON "cities"  ("state_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4aa0d9a52c36ff93415934e2d2" ON "cities"  ("country_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL, "email" text, "phone" text, "google_sub" text, "name" text NOT NULL, "location" text, "avatar_key" text, "notify_inquiries" boolean NOT NULL DEFAULT false, "notify_inspections" boolean NOT NULL DEFAULT false, "notify_saved_properties" boolean NOT NULL DEFAULT false, "password_hash" text, "session_version" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "UQ_a000cca60bcf04454e727699490" UNIQUE ("phone"), CONSTRAINT "UQ_68b61ba0fb359b93b517cf1073d" UNIQUE ("google_sub"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "property_conversation_messages" ADD CONSTRAINT "FK_02108d3d63a7b926e4e17bf34c8" FOREIGN KEY ("conversation_id") REFERENCES "property_conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "property_message_reactions" ADD CONSTRAINT "FK_b8c0cf9484f47e3074dd75a1a1c" FOREIGN KEY ("message_id") REFERENCES "property_conversation_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "states" ADD CONSTRAINT "FK_f3bbd0bc19bb6d8a887add08461" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cities" ADD CONSTRAINT "FK_1229b56aa12cae674b824fccd13" FOREIGN KEY ("state_id") REFERENCES "states"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cities" ADD CONSTRAINT "FK_4aa0d9a52c36ff93415934e2d2b" FOREIGN KEY ("country_id") REFERENCES "countries"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  private async alignExisting(queryRunner: QueryRunner): Promise<void> {
    // The previous task still holds table locks during a rollout. A short wait
    // keeps one blocked statement from stalling startup until ECS stops the task.
    await queryRunner.query(`SET LOCAL lock_timeout = '5s'`);
    const steps = [
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_key" text`,
      `ALTER TABLE "property_conversation_messages" ADD COLUMN IF NOT EXISTS "reply_to_message_id" uuid`,
      `ALTER TABLE "property_conversation_messages" ADD COLUMN IF NOT EXISTS "read_at" TIMESTAMP WITH TIME ZONE`,
      `ALTER TABLE "property_conversation_messages" DROP CONSTRAINT IF EXISTS "property_conversation_messages_conversation_id_fkey"`,
      `ALTER TABLE "property_message_reactions" DROP CONSTRAINT IF EXISTS "property_message_reactions_message_id_fkey"`,
      `DROP INDEX IF EXISTS "public"."idx_property_conversations_seeker"`,
      `DROP INDEX IF EXISTS "public"."idx_conversation_messages_conversation"`,
      `DROP INDEX IF EXISTS "public"."idx_user_notifications_user_created"`,
      `ALTER TABLE "property_conversations" DROP CONSTRAINT IF EXISTS "property_conversations_property_id_seeker_user_id_key"`,
      `ALTER TABLE "property_message_reactions" DROP CONSTRAINT IF EXISTS "property_message_reactions_message_id_user_id_key"`,
      `ALTER TABLE "user_notifications" DROP CONSTRAINT IF EXISTS "user_notifications_user_id_source_key_key"`,
      `CREATE INDEX IF NOT EXISTS "IDX_70cb26f37a7646eae6fb098b6b" ON "property_conversations" ("property_id")`,
      `CREATE INDEX IF NOT EXISTS "IDX_8ef3ae558bd24e49a398113936" ON "property_conversations" ("seeker_user_id")`,
      `CREATE INDEX IF NOT EXISTS "IDX_02108d3d63a7b926e4e17bf34c" ON "property_conversation_messages" ("conversation_id")`,
      `CREATE INDEX IF NOT EXISTS "IDX_9aa98981bf23ccc19b10f7701f" ON "property_conversation_messages" ("sender_user_id")`,
      `CREATE INDEX IF NOT EXISTS "IDX_b8c0cf9484f47e3074dd75a1a1" ON "property_message_reactions" ("message_id")`,
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_0462787c92b57b424e578b9490" ON "property_message_reactions" ("message_id", "user_id")`,
      `CREATE INDEX IF NOT EXISTS "IDX_0916e1b2f06a900a62ffcb9f59" ON "user_notifications" ("user_id", "created_at")`,
    ];
    for (const sql of steps) {
      await this.tryStep(queryRunner, sql);
    }
    await this.addConstraint(
      queryRunner,
      `ALTER TABLE "property_conversations" ADD CONSTRAINT "UQ_35b76e53fa64c519e685bfa8bdc" UNIQUE ("property_id", "seeker_user_id")`,
    );
    await this.addConstraint(
      queryRunner,
      `ALTER TABLE "user_notifications" ADD CONSTRAINT "UQ_7a96c69684a702733c244d9b2df" UNIQUE ("user_id", "source_key")`,
    );
    await this.addConstraint(
      queryRunner,
      `ALTER TABLE "property_conversation_messages" ADD CONSTRAINT "FK_02108d3d63a7b926e4e17bf34c8" FOREIGN KEY ("conversation_id") REFERENCES "property_conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await this.addConstraint(
      queryRunner,
      `ALTER TABLE "property_message_reactions" ADD CONSTRAINT "FK_b8c0cf9484f47e3074dd75a1a1c" FOREIGN KEY ("message_id") REFERENCES "property_conversation_messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  private async tryStep(queryRunner: QueryRunner, sql: string) {
    await queryRunner.query('SAVEPOINT schema_align');
    try {
      await queryRunner.query(sql);
      await queryRunner.query('RELEASE SAVEPOINT schema_align');
    } catch (error) {
      await queryRunner.query('ROLLBACK TO SAVEPOINT schema_align');
      await queryRunner.query('RELEASE SAVEPOINT schema_align');
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Schema align skipped: ${message}`);
    }
  }

  private async addConstraint(queryRunner: QueryRunner, sql: string) {
    await this.tryStep(
      queryRunner,
      `
            DO $$
            BEGIN
                ${sql};
            EXCEPTION
                WHEN duplicate_object THEN NULL;
            END
            $$;
        `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cities" DROP CONSTRAINT "FK_4aa0d9a52c36ff93415934e2d2b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cities" DROP CONSTRAINT "FK_1229b56aa12cae674b824fccd13"`,
    );
    await queryRunner.query(
      `ALTER TABLE "states" DROP CONSTRAINT "FK_f3bbd0bc19bb6d8a887add08461"`,
    );
    await queryRunner.query(
      `ALTER TABLE "property_message_reactions" DROP CONSTRAINT "FK_b8c0cf9484f47e3074dd75a1a1c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "property_conversation_messages" DROP CONSTRAINT "FK_02108d3d63a7b926e4e17bf34c8"`,
    );
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4aa0d9a52c36ff93415934e2d2"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1229b56aa12cae674b824fccd1"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_33966c7a32e22753a7d88ecad9"`,
    );
    await queryRunner.query(`DROP TABLE "cities"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f3bbd0bc19bb6d8a887add0846"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4833f8de79294fba5ef9d2fd9a"`,
    );
    await queryRunner.query(`DROP TABLE "states"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b29f9172f8b660e7834000c424"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9706e3c52695ce44a202f24c26"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9059c31ef3661bff6e66e5e3f5"`,
    );
    await queryRunner.query(`DROP TABLE "countries"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3ee2fe01621de23dea02039762"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_fa159efc74565d76f573c13bac"`,
    );
    await queryRunner.query(`DROP TABLE "saved_properties"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_089e10e6f1282e7b4bd0c58263"`,
    );
    await queryRunner.query(`DROP TABLE "properties"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0916e1b2f06a900a62ffcb9f59"`,
    );
    await queryRunner.query(`DROP TABLE "user_notifications"`);
    await queryRunner.query(`DROP TABLE "notes"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_482cd2815e7bcf1b0511696f66"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3fd952b7e6ba1692dfd64476f0"`,
    );
    await queryRunner.query(`DROP TABLE "property_rental_applications"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_bb4278f73df4cfb8b300e42cd5"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_bb4b68947d549b67dd6ae1d5d5"`,
    );
    await queryRunner.query(`DROP TABLE "property_offers"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0462787c92b57b424e578b9490"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b8c0cf9484f47e3074dd75a1a1"`,
    );
    await queryRunner.query(`DROP TABLE "property_message_reactions"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9a2e48010772d7f592b2484f6d"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4b7d1f2243f35da7a97940a960"`,
    );
    await queryRunner.query(`DROP TABLE "property_inquiries"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_06154ce273f9b649b0b05a503e"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7694b36d61d9cfe5b67167891e"`,
    );
    await queryRunner.query(`DROP TABLE "property_inspections"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9aa98981bf23ccc19b10f7701f"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_02108d3d63a7b926e4e17bf34c"`,
    );
    await queryRunner.query(`DROP TABLE "property_conversation_messages"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_8ef3ae558bd24e49a398113936"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_70cb26f37a7646eae6fb098b6b"`,
    );
    await queryRunner.query(`DROP TABLE "property_conversations"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_354812ca699d4ef13f87119f89"`,
    );
    await queryRunner.query(`DROP TABLE "amenities"`);
    await queryRunner.query(`DROP TABLE "revoked_access_tokens"`);
    await queryRunner.query(`DROP TABLE "otp_challenges"`);
  }
}

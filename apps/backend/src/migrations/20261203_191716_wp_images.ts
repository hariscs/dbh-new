import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "wp_images" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wp_id" numeric NOT NULL,
  	"title" varchar,
  	"url" varchar NOT NULL,
  	"alt" varchar,
  	"caption" varchar,
  	"width" numeric,
  	"height" numeric,
  	"sizes" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "wp_images_id" integer;
  CREATE UNIQUE INDEX "wp_images_wp_id_idx" ON "wp_images" USING btree ("wp_id");
  CREATE INDEX "wp_images_updated_at_idx" ON "wp_images" USING btree ("updated_at");
  CREATE INDEX "wp_images_created_at_idx" ON "wp_images" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_wp_images_fk" FOREIGN KEY ("wp_images_id") REFERENCES "public"."wp_images"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_wp_images_id_idx" ON "payload_locked_documents_rels" USING btree ("wp_images_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "wp_images" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "wp_images" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_wp_images_fk";
  
  DROP INDEX "payload_locked_documents_rels_wp_images_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "wp_images_id";`)
}

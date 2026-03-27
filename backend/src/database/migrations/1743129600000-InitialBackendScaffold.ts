import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialBackendScaffold1743129600000 implements MigrationInterface {
  name = 'InitialBackendScaffold1743129600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
    await queryRunner.query(
      `CREATE TYPE "users_role_enum" AS ENUM ('superadmin', 'system_admin', 'tenant_admin', 'readonly')`,
    );
    await queryRunner.query(
      `CREATE TYPE "tenants_status_enum" AS ENUM ('active', 'suspended', 'archived')`,
    );
    await queryRunner.query(
      `CREATE TYPE "tenants_provisioning_status_enum" AS ENUM ('pending', 'applying', 'active', 'failed', 'deleting')`,
    );
    await queryRunner.query(
      `CREATE TYPE "buckets_provisioning_status_enum" AS ENUM ('pending', 'applying', 'active', 'failed', 'deleting')`,
    );
    await queryRunner.query(
      `CREATE TYPE "tenant_users_role_enum" AS ENUM ('tenant_admin', 'readonly')`,
    );

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" character varying NOT NULL,
        "password_hash" character varying NOT NULL,
        "role" "users_role_enum" NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "systems" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying NOT NULL,
        "slug" character varying NOT NULL,
        "description" text,
        "is_multi_tenant" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_systems_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_systems_slug" UNIQUE ("slug")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "policy_templates" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" character varying NOT NULL,
        "description" text,
        "policy_document" jsonb NOT NULL,
        "is_system_default" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_policy_templates_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_policy_templates_name" UNIQUE ("name")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "tenants" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "system_id" uuid NOT NULL,
        "name" character varying NOT NULL,
        "slug" character varying NOT NULL,
        "status" "tenants_status_enum" NOT NULL,
        "quota_bytes" bigint,
        "provisioning_status" "tenants_provisioning_status_enum" NOT NULL DEFAULT 'pending',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_tenants_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_tenants_system_slug" UNIQUE ("system_id", "slug"),
        CONSTRAINT "FK_tenants_system_id" FOREIGN KEY ("system_id") REFERENCES "systems"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "buckets" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "system_id" uuid NOT NULL,
        "tenant_id" uuid,
        "bucket_name" character varying NOT NULL,
        "purpose" character varying NOT NULL,
        "provisioning_status" "buckets_provisioning_status_enum" NOT NULL DEFAULT 'pending',
        "minio_synced_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_buckets_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_buckets_bucket_name" UNIQUE ("bucket_name"),
        CONSTRAINT "FK_buckets_system_id" FOREIGN KEY ("system_id") REFERENCES "systems"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_buckets_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "access_keys" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "system_id" uuid NOT NULL,
        "tenant_id" uuid,
        "access_key" character varying NOT NULL,
        "description" character varying,
        "policy_template_id" uuid NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "last_used" TIMESTAMPTZ,
        "expires_at" TIMESTAMPTZ,
        "created_by" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_access_keys_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_access_keys_access_key" UNIQUE ("access_key"),
        CONSTRAINT "FK_access_keys_system_id" FOREIGN KEY ("system_id") REFERENCES "systems"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_access_keys_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_access_keys_policy_template_id" FOREIGN KEY ("policy_template_id") REFERENCES "policy_templates"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_access_keys_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "actor_type" character varying NOT NULL,
        "actor_id" uuid NOT NULL,
        "action" character varying NOT NULL,
        "resource" character varying NOT NULL,
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_audit_logs_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "tenant_users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "tenant_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" "tenant_users_role_enum" NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_tenant_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_tenant_users_tenant_user" UNIQUE ("tenant_id", "user_id"),
        CONSTRAINT "FK_tenant_users_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_tenant_users_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "tenant_users"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
    await queryRunner.query(`DROP TABLE "access_keys"`);
    await queryRunner.query(`DROP TABLE "buckets"`);
    await queryRunner.query(`DROP TABLE "tenants"`);
    await queryRunner.query(`DROP TABLE "policy_templates"`);
    await queryRunner.query(`DROP TABLE "systems"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "tenant_users_role_enum"`);
    await queryRunner.query(`DROP TYPE "buckets_provisioning_status_enum"`);
    await queryRunner.query(`DROP TYPE "tenants_provisioning_status_enum"`);
    await queryRunner.query(`DROP TYPE "tenants_status_enum"`);
    await queryRunner.query(`DROP TYPE "users_role_enum"`);
  }
}

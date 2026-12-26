import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsers1798324304385 implements MigrationInterface {
  name = 'CreateUsers1798324304385';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" text NOT NULL,
        "password_hash" text NOT NULL,
        "role" text NOT NULL DEFAULT 'user',
        "is_active" boolean NOT NULL DEFAULT true,
        "token_version" integer NOT NULL DEFAULT 1,
        "password_changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "last_login_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "users_email_unique" UNIQUE ("email"),
        CONSTRAINT "users_email_normalized" CHECK (email <> '' AND email = lower(btrim(email))),
        CONSTRAINT "users_role_check" CHECK (role IN ('user', 'admin')),
        CONSTRAINT "users_token_version_check" CHECK (token_version >= 1)
      )
    `);
    // Sin OR REPLACE: si ya existe una función con ese nombre, se prefiere fallar.
    await queryRunner.query(`
      CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        NEW.updated_at := now();
        RETURN NEW;
      END;
      $$
    `);
    await queryRunner.query(`
      CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON "users"
      FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER trg_users_updated_at ON "users"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP FUNCTION set_updated_at()`);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

/** US-24: cuentas de jugador (nombre de usuario, Google/Discord y códigos por email). */
export class AddPlayerAccounts1798514940307 implements MigrationInterface {
  name = 'AddPlayerAccounts1798514940307';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "users" ADD "username" text`);
    await queryRunner.query(
      `ALTER TABLE "users" ADD "username_changed_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "email_verified_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "deletion_scheduled_at" TIMESTAMP WITH TIME ZONE`,
    );
    // Las cuentas existentes son administradores creados por comando: verificadas.
    await queryRunner.query(
      `UPDATE "users" SET "email_verified_at" = "created_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "users_username_unique" UNIQUE ("username")`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "users_username_format" CHECK (username ~ '^[a-z0-9_-]{3,20}$')`,
    );
    // Las cuentas no admin que existieran sin nombre reciben uno provisorio
    // (`usuario-` y 8 caracteres del id), que cumple el formato; el admin lo
    // cambia con `pnpm admin:usuario usuario` (A-006).
    await queryRunner.query(
      `UPDATE "users" SET "username" = 'usuario-' || left(replace("id"::text, '-', ''), 8) WHERE "username" IS NULL AND "role" <> 'admin'`,
    );
    // Solo los administradores previos a la US-24 pueden no tener nombre (R39).
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "users_username_required" CHECK (username IS NOT NULL OR role = 'admin')`,
    );
    // Un administrador entra solo con contraseña (R37).
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "users_admin_password" CHECK (role <> 'admin' OR password_hash IS NOT NULL)`,
    );

    await queryRunner.query(`
      CREATE TABLE "user_identities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "provider" text NOT NULL,
        "provider_user_id" text NOT NULL,
        "email" text NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "user_identities_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "user_identities_provider_user_unique" UNIQUE ("provider", "provider_user_id"),
        CONSTRAINT "user_identities_user_provider_unique" UNIQUE ("user_id", "provider"),
        CONSTRAINT "user_identities_provider_check" CHECK (provider IN ('google', 'discord')),
        CONSTRAINT "user_identities_email_normalized" CHECK (email <> '' AND email = lower(btrim(email)))
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "user_identities" ADD CONSTRAINT "user_identities_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(`
      CREATE TABLE "email_codes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "purpose" text NOT NULL,
        "code_hash" text NOT NULL,
        "attempts" integer NOT NULL DEFAULT 0,
        "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "email_codes_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "email_codes_user_purpose_unique" UNIQUE ("user_id", "purpose"),
        CONSTRAINT "email_codes_purpose_check" CHECK (purpose IN ('verify_email', 'reset_password')),
        CONSTRAINT "email_codes_attempts_check" CHECK (attempts BETWEEN 0 AND 5)
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "email_codes" ADD CONSTRAINT "email_codes_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const [{ total }] = (await queryRunner.query(
      `SELECT count(*)::int AS total FROM "users" WHERE "password_hash" IS NULL`,
    )) as { total: number }[];
    if (total > 0) {
      throw new Error(
        `No se puede revertir AddPlayerAccounts: ${total} cuenta(s) no tienen contraseña (solo Google o Discord). Borralas o asignales una contraseña antes de revertir.`,
      );
    }
    await queryRunner.query(`DROP TABLE "email_codes"`);
    await queryRunner.query(`DROP TABLE "user_identities"`);
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT "users_admin_password"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT "users_username_required"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT "users_username_format"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT "users_username_unique"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "deletion_scheduled_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "email_verified_at"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "username_changed_at"`,
    );
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "username"`);
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "password_hash" SET NOT NULL`,
    );
  }
}

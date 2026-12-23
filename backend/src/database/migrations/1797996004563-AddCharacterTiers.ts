import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCharacterTiers1797996004563 implements MigrationInterface {
    name = 'AddCharacterTiers1797996004563'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."character_tiers_mode_enum" AS ENUM('MOC', 'PURE_FICTION', 'APOCALYPTIC_SHADOW')`);
        await queryRunner.query(`CREATE TYPE "public"."character_tiers_tier_enum" AS ENUM('SS', 'S', 'A', 'B', 'C')`);
        await queryRunner.query(`CREATE TABLE "character_tiers" ("id" SERIAL NOT NULL, "character_id" integer NOT NULL, "mode" "public"."character_tiers_mode_enum" NOT NULL, "tier" "public"."character_tiers_tier_enum" NOT NULL, "position" integer NOT NULL, "patch" character varying(10) NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_667065621aff80b59be349d4d2e" UNIQUE ("character_id", "mode"), CONSTRAINT "PK_b36e081e9aa52d7bd3775a5bf33" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "character_tiers" ADD CONSTRAINT "FK_6a06d1b43409a81277934dfabec" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "character_tiers" DROP CONSTRAINT "FK_6a06d1b43409a81277934dfabec"`);
        await queryRunner.query(`DROP TABLE "character_tiers"`);
        await queryRunner.query(`DROP TYPE "public"."character_tiers_tier_enum"`);
        await queryRunner.query(`DROP TYPE "public"."character_tiers_mode_enum"`);
    }

}

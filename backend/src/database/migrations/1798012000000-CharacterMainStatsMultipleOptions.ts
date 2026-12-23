import { MigrationInterface, QueryRunner } from "typeorm";

export class CharacterMainStatsMultipleOptions1798012000000 implements MigrationInterface {
    name = 'CharacterMainStatsMultipleOptions1798012000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Las filas existentes quedan como primera opción de su ranura (position 1)
        await queryRunner.query(`ALTER TABLE "character_main_stats" ADD "position" integer NOT NULL DEFAULT 1`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" ALTER COLUMN "position" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" DROP CONSTRAINT "PK_c251806552fa05182b45029587b"`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" ADD CONSTRAINT "PK_3445c64831d276d0e17f8cbb374" PRIMARY KEY ("character_id", "slot", "property")`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" ADD CONSTRAINT "UQ_55f9334e7871222ef2a3a61b812" UNIQUE ("character_id", "slot", "position")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Conserva solo la primera opción de cada ranura: la PK vieja admite una fila por ranura
        await queryRunner.query(`DELETE FROM "character_main_stats" AS "m" WHERE "m"."position" > (SELECT MIN("o"."position") FROM "character_main_stats" AS "o" WHERE "o"."character_id" = "m"."character_id" AND "o"."slot" = "m"."slot")`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" DROP CONSTRAINT "UQ_55f9334e7871222ef2a3a61b812"`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" DROP CONSTRAINT "PK_3445c64831d276d0e17f8cbb374"`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" ADD CONSTRAINT "PK_c251806552fa05182b45029587b" PRIMARY KEY ("character_id", "slot")`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" DROP COLUMN "position"`);
    }

}

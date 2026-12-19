import { MigrationInterface, QueryRunner } from "typeorm";

export class FixPromotionOrphans1797722208401 implements MigrationInterface {
    name = 'FixPromotionOrphans1797722208401'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Limpieza previa: cada sync de personajes insertaba promociones nuevas y dejaba las viejas
        // con character_id NULL (y sus materiales colgando). Son filas huérfanas y hay que borrarlas
        // antes de poder marcar las columnas como NOT NULL.
        await queryRunner.query(`DELETE FROM "promotion_materials" WHERE "promotion_id" IS NULL OR "promotion_id" IN (SELECT "id" FROM "character_promotions" WHERE "character_id" IS NULL)`);
        await queryRunner.query(`DELETE FROM "character_promotions" WHERE "character_id" IS NULL`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" DROP CONSTRAINT "FK_e0ec0dc2241e752fb5d82c7567d"`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" ALTER COLUMN "promotion_id" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "character_promotions" DROP CONSTRAINT "FK_e278846ac48fcad3b35b3da6217"`);
        await queryRunner.query(`ALTER TABLE "character_promotions" ALTER COLUMN "character_id" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" ADD CONSTRAINT "FK_e0ec0dc2241e752fb5d82c7567d" FOREIGN KEY ("promotion_id") REFERENCES "character_promotions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "character_promotions" ADD CONSTRAINT "FK_e278846ac48fcad3b35b3da6217" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Las filas huérfanas borradas en `up` eran basura y no se restauran.
        await queryRunner.query(`ALTER TABLE "character_promotions" DROP CONSTRAINT "FK_e278846ac48fcad3b35b3da6217"`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" DROP CONSTRAINT "FK_e0ec0dc2241e752fb5d82c7567d"`);
        await queryRunner.query(`ALTER TABLE "character_promotions" ALTER COLUMN "character_id" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "character_promotions" ADD CONSTRAINT "FK_e278846ac48fcad3b35b3da6217" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" ALTER COLUMN "promotion_id" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" ADD CONSTRAINT "FK_e0ec0dc2241e752fb5d82c7567d" FOREIGN KEY ("promotion_id") REFERENCES "character_promotions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}

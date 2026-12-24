import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSkillTreeTexts1798015600000 implements MigrationInterface {
    name = 'AddSkillTreeTexts1798015600000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Aditiva: las filas existentes quedan con name/desc null y params [] hasta volver a sincronizar
        await queryRunner.query(`ALTER TABLE "character_skill_trees" ADD "name" character varying`);
        await queryRunner.query(`ALTER TABLE "character_skill_trees" ADD "desc" text`);
        await queryRunner.query(`ALTER TABLE "character_skill_trees" ADD "params" jsonb NOT NULL DEFAULT '[]'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "character_skill_trees" DROP COLUMN "params"`);
        await queryRunner.query(`ALTER TABLE "character_skill_trees" DROP COLUMN "desc"`);
        await queryRunner.query(`ALTER TABLE "character_skill_trees" DROP COLUMN "name"`);
    }

}

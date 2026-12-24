import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCharacterSummaries1798081588061 implements MigrationInterface {
    name = 'AddCharacterSummaries1798081588061'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Tabla nueva: pros, contras y parche por personaje. Se borran junto con el personaje
        await queryRunner.query(`CREATE TABLE "character_summaries" ("character_id" integer NOT NULL, "pros" text array NOT NULL, "cons" text array NOT NULL, "patch" character varying(10) NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_23f7b19e85997aae8599e3ff009" PRIMARY KEY ("character_id"))`);
        await queryRunner.query(`ALTER TABLE "character_summaries" ADD CONSTRAINT "FK_23f7b19e85997aae8599e3ff009" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "character_summaries" DROP CONSTRAINT "FK_23f7b19e85997aae8599e3ff009"`);
        await queryRunner.query(`DROP TABLE "character_summaries"`);
    }

}

import { MigrationInterface, QueryRunner } from "typeorm";

export class AddRelicMainAffixesAndCharacterMainStats1798008887187 implements MigrationInterface {
    name = 'AddRelicMainAffixesAndCharacterMainStats1798008887187'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "character_main_stats" ("character_id" integer NOT NULL, "slot" character varying(10) NOT NULL, "property" character varying(60) NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c251806552fa05182b45029587b" PRIMARY KEY ("character_id", "slot"))`);
        await queryRunner.query(`CREATE TABLE "relic_main_affixes" ("group_id" integer NOT NULL, "affix_id" integer NOT NULL, "property" character varying(60) NOT NULL, "name" character varying(120) NOT NULL, "is_percent" boolean NOT NULL, "base" double precision NOT NULL, "step" double precision NOT NULL, CONSTRAINT "PK_fd84dae71570b08d15a3350fc17" PRIMARY KEY ("group_id", "affix_id"))`);
        await queryRunner.query(`ALTER TABLE "character_main_stats" ADD CONSTRAINT "FK_0d1176dbca46b70f18596430772" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "character_main_stats" DROP CONSTRAINT "FK_0d1176dbca46b70f18596430772"`);
        await queryRunner.query(`DROP TABLE "relic_main_affixes"`);
        await queryRunner.query(`DROP TABLE "character_main_stats"`);
    }

}

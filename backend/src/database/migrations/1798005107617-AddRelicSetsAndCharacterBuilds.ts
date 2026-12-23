import { MigrationInterface, QueryRunner } from "typeorm";

export class AddRelicSetsAndCharacterBuilds1798005107617 implements MigrationInterface {
    name = 'AddRelicSetsAndCharacterBuilds1798005107617'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."character_builds_kind_enum" AS ENUM('light_cone', 'relic_set', 'planar')`);
        await queryRunner.query(`CREATE TYPE "public"."character_builds_priority_enum" AS ENUM('S', 'A', 'B')`);
        await queryRunner.query(`CREATE TABLE "character_builds" ("id" SERIAL NOT NULL, "character_id" integer NOT NULL, "kind" "public"."character_builds_kind_enum" NOT NULL, "item_id" integer NOT NULL, "priority" "public"."character_builds_priority_enum" NOT NULL, "position" integer NOT NULL, "note" text, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_06cfdce8cb3b7d0ff5326a3f0ef" UNIQUE ("character_id", "kind", "item_id"), CONSTRAINT "PK_156295df33bcdeab4121bd17d3c" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "relic_sets" ("id" integer NOT NULL, "name" character varying(150) NOT NULL, "desc_two" text NOT NULL, "desc_four" text, "properties_two" jsonb NOT NULL DEFAULT '[]', "properties_four" jsonb, "icon" text NOT NULL, "is_planar" boolean NOT NULL, CONSTRAINT "PK_68910f231da6f17eab1a839d822" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "character_builds" ADD CONSTRAINT "FK_db328998407d4be393a0f735d95" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "character_builds" DROP CONSTRAINT "FK_db328998407d4be393a0f735d95"`);
        await queryRunner.query(`DROP TABLE "relic_sets"`);
        await queryRunner.query(`DROP TABLE "character_builds"`);
        await queryRunner.query(`DROP TYPE "public"."character_builds_priority_enum"`);
        await queryRunner.query(`DROP TYPE "public"."character_builds_kind_enum"`);
    }

}

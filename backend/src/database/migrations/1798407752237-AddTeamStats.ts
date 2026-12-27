import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTeamStats1798407752237 implements MigrationInterface {
  name = 'AddTeamStats1798407752237';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "character_partners" ("character_id" integer NOT NULL, "partner_id" integer NOT NULL, "eidolon_group" character varying(5) NOT NULL, "rate" double precision NOT NULL, "avg_rounds" double precision, "uses" integer NOT NULL, CONSTRAINT "PK_7b3aafcaae0ee41c159694f46ef" PRIMARY KEY ("character_id", "partner_id", "eidolon_group"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_character_partners_partner" ON "character_partners"  ("partner_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "character_play_stats" ("character_id" integer NOT NULL, "speed" double precision, "energy_regen" double precision, CONSTRAINT "PK_d6686dfd9d4fe72c5076cb3313a" PRIMARY KEY ("character_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "team_stat_snapshots" ("id" integer NOT NULL, "version" character varying(20) NOT NULL, "phase_name" character varying(120), "phase_start" date, "phase_end" date, "collected_at" date NOT NULL, "players" integer NOT NULL, "imported_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_e90063a9b04c26d168197975a5e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "team_usages" ("id" SERIAL NOT NULL, "eidolon_group" character varying(5) NOT NULL, "character_1_id" integer NOT NULL, "character_2_id" integer NOT NULL, "character_3_id" integer NOT NULL, "character_4_id" integer NOT NULL, "usage" double precision NOT NULL, "avg_rounds" double precision, CONSTRAINT "PK_89c608d1310c0bb2ff29a026646" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_team_usages_character_1" ON "team_usages"  ("character_1_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_team_usages_character_2" ON "team_usages"  ("character_2_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_team_usages_character_3" ON "team_usages"  ("character_3_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_team_usages_character_4" ON "team_usages"  ("character_4_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "character_partners" ADD CONSTRAINT "FK_9b37559904245ad9f4c59417e1e" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "character_partners" ADD CONSTRAINT "FK_8f684a15abbc2609633110c827a" FOREIGN KEY ("partner_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "character_play_stats" ADD CONSTRAINT "FK_d6686dfd9d4fe72c5076cb3313a" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_usages" ADD CONSTRAINT "FK_3cd6f4d98ddd93ab59321ef9404" FOREIGN KEY ("character_1_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_usages" ADD CONSTRAINT "FK_46eab9b0dafd078ef7af493ecd3" FOREIGN KEY ("character_2_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_usages" ADD CONSTRAINT "FK_22507f8bbffe5993f56c2731ecd" FOREIGN KEY ("character_3_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_usages" ADD CONSTRAINT "FK_f9583ad2b1aa4b0b82ab7e1958a" FOREIGN KEY ("character_4_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "team_usages" DROP CONSTRAINT "FK_f9583ad2b1aa4b0b82ab7e1958a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_usages" DROP CONSTRAINT "FK_22507f8bbffe5993f56c2731ecd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_usages" DROP CONSTRAINT "FK_46eab9b0dafd078ef7af493ecd3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "team_usages" DROP CONSTRAINT "FK_3cd6f4d98ddd93ab59321ef9404"`,
    );
    await queryRunner.query(
      `ALTER TABLE "character_play_stats" DROP CONSTRAINT "FK_d6686dfd9d4fe72c5076cb3313a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "character_partners" DROP CONSTRAINT "FK_8f684a15abbc2609633110c827a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "character_partners" DROP CONSTRAINT "FK_9b37559904245ad9f4c59417e1e"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_team_usages_character_4"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_team_usages_character_3"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_team_usages_character_2"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_team_usages_character_1"`,
    );
    await queryRunner.query(`DROP TABLE "team_usages"`);
    await queryRunner.query(`DROP TABLE "team_stat_snapshots"`);
    await queryRunner.query(`DROP TABLE "character_play_stats"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_character_partners_partner"`,
    );
    await queryRunner.query(`DROP TABLE "character_partners"`);
  }
}

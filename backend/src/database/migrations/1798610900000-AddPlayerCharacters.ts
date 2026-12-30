import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * US-16: UID vinculado, personajes del jugador y sus reliquias, más el catálogo
 * `relic_sub_affixes`. Solo crea tablas: no toca ninguna existente. Los ids del
 * catálogo (personajes, conos, piezas, afijos) no llevan clave foránea.
 */
export class AddPlayerCharacters1798610900000 implements MigrationInterface {
  name = 'AddPlayerCharacters1798610900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "game_accounts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "uid" text NOT NULL,
        "nickname" text NOT NULL,
        "level" integer NOT NULL,
        "verified_at" TIMESTAMP WITH TIME ZONE NOT NULL,
        "synced_at" TIMESTAMP WITH TIME ZONE,
        "next_sync_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "game_accounts_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "game_accounts_user_unique" UNIQUE ("user_id"),
        CONSTRAINT "game_accounts_uid_unique" UNIQUE ("uid"),
        CONSTRAINT "game_accounts_uid_format" CHECK (uid ~ '^[1-9][0-9]{8}$')
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "game_accounts" ADD CONSTRAINT "game_accounts_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(`
      CREATE TABLE "player_characters" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "character_id" integer NOT NULL,
        "variant_id" integer NOT NULL,
        "source" text NOT NULL,
        "level" integer NOT NULL,
        "promotion" integer NOT NULL,
        "eidolon" integer NOT NULL,
        "enhanced_id" integer,
        "traces" jsonb NOT NULL,
        "light_cone_id" integer,
        "light_cone_level" integer,
        "light_cone_promotion" integer,
        "light_cone_superimposition" integer,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "player_characters_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "player_characters_user_character_unique" UNIQUE ("user_id", "character_id"),
        CONSTRAINT "player_characters_source_check" CHECK (source IN ('enka', 'manual')),
        CONSTRAINT "player_characters_level_check" CHECK (level BETWEEN 1 AND 80),
        CONSTRAINT "player_characters_promotion_check" CHECK (promotion BETWEEN 0 AND 6),
        CONSTRAINT "player_characters_eidolon_check" CHECK (eidolon BETWEEN 0 AND 6),
        CONSTRAINT "player_characters_traces_check" CHECK (jsonb_typeof(traces) = 'array'),
        CONSTRAINT "player_characters_light_cone_check" CHECK ((light_cone_id IS NULL AND light_cone_level IS NULL AND light_cone_promotion IS NULL AND light_cone_superimposition IS NULL) OR (light_cone_id IS NOT NULL AND light_cone_level IS NOT NULL AND light_cone_promotion IS NOT NULL AND light_cone_superimposition IS NOT NULL)),
        CONSTRAINT "player_characters_light_cone_ranges" CHECK (light_cone_level BETWEEN 1 AND 80 AND light_cone_promotion BETWEEN 0 AND 6 AND light_cone_superimposition BETWEEN 1 AND 5)
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "player_characters" ADD CONSTRAINT "player_characters_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    await queryRunner.query(`
      CREATE TABLE "player_relics" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "player_character_id" uuid NOT NULL,
        "slot" text NOT NULL,
        "relic_id" integer NOT NULL,
        "level" integer NOT NULL,
        "main_affix_id" integer NOT NULL,
        "sub_affixes" jsonb NOT NULL,
        "source" text NOT NULL,
        CONSTRAINT "player_relics_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "player_relics_character_slot_unique" UNIQUE ("player_character_id", "slot"),
        CONSTRAINT "player_relics_slot_check" CHECK (slot IN ('HEAD', 'HAND', 'BODY', 'FOOT', 'NECK', 'OBJECT')),
        CONSTRAINT "player_relics_level_check" CHECK (level BETWEEN 0 AND 15),
        CONSTRAINT "player_relics_source_check" CHECK (source IN ('enka', 'manual')),
        CONSTRAINT "player_relics_sub_affixes_check" CHECK (jsonb_typeof(sub_affixes) = 'array' AND jsonb_array_length(sub_affixes) <= 4)
      )
    `);
    await queryRunner.query(
      `ALTER TABLE "player_relics" ADD CONSTRAINT "player_relics_character_fk" FOREIGN KEY ("player_character_id") REFERENCES "player_characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Catálogo de substats (StarRailRes); lo llena POST /relics/sync.
    await queryRunner.query(`
      CREATE TABLE "relic_sub_affixes" (
        "group_id" integer NOT NULL,
        "affix_id" integer NOT NULL,
        "property" character varying(60) NOT NULL,
        "name" character varying(120) NOT NULL,
        "is_percent" boolean NOT NULL,
        "base" double precision NOT NULL,
        "step" double precision NOT NULL,
        "step_num" integer NOT NULL,
        CONSTRAINT "PK_b56bebf26d99ef7cf04b0609840" PRIMARY KEY ("group_id", "affix_id")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Las claves foráneas se van con sus tablas.
    await queryRunner.query(`DROP TABLE "relic_sub_affixes"`);
    await queryRunner.query(`DROP TABLE "player_relics"`);
    await queryRunner.query(`DROP TABLE "player_characters"`);
    await queryRunner.query(`DROP TABLE "game_accounts"`);
  }
}

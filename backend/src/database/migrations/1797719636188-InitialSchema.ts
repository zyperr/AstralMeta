import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1797719636188 implements MigrationInterface {
    name = 'InitialSchema1797719636188'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "character_skills" ("id" integer NOT NULL, "name" character varying NOT NULL, "max_level" integer NOT NULL, "element" character varying NOT NULL, "type_text" character varying NOT NULL, "effect_text" character varying NOT NULL, "desc" text NOT NULL, "params" jsonb NOT NULL DEFAULT '[]', "icon" character varying, "energy_gain" integer, "break_main" double precision, "break_all" double precision, "break_adjacent" double precision, "sp_cost" integer, "sp_gain" integer, "character_id" integer, CONSTRAINT "PK_941a4450f93ed54425c28340d43" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "character_skill_trees" ("id" integer NOT NULL, "max_level" integer NOT NULL, "anchor" character varying NOT NULL, "pre_points" integer array NOT NULL DEFAULT '{}', "levels" jsonb NOT NULL DEFAULT '[]', "icon" character varying, "character_id" integer, CONSTRAINT "PK_8a463c3b75669739c9da2caa752" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "character_ranks" ("id" integer NOT NULL, "rank" integer NOT NULL, "name" character varying NOT NULL, "desc" text NOT NULL, "params" jsonb NOT NULL DEFAULT '[]', "icon" text NOT NULL, "level_up_skills" jsonb NOT NULL DEFAULT '{}', "character_id" integer, CONSTRAINT "PK_1054d1514300b3652abd6672600" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "characters" ("id" integer NOT NULL, "name" character varying(100) NOT NULL, "rarity" integer NOT NULL, "path" character varying(50) NOT NULL, "element" character varying(50) NOT NULL, "max_sp" integer, "intro" text, "icon" text NOT NULL, "preview" text NOT NULL, "portrait" text NOT NULL, "alt_icon" text, "alt_preview" text, "alt_portrait" text, CONSTRAINT "PK_9d731e05758f26b9315dac5e378" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "items" ("id" integer NOT NULL, "name" character varying(200) NOT NULL, "type" character varying(100) NOT NULL, "subType" character varying(100), "rarity" integer NOT NULL, "icon" text, "comeFrom" text array NOT NULL DEFAULT '{}', "description" text, CONSTRAINT "PK_ba5885359424c15ca6b9e79bcf6" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "promotion_materials" ("id" SERIAL NOT NULL, "quantity" integer NOT NULL, "item_id" integer NOT NULL, "promotion_id" integer, CONSTRAINT "PK_f2233776aa32590dba94cde2bbc" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "character_promotions" ("id" SERIAL NOT NULL, "ascension_level" integer NOT NULL, "hp_base" double precision NOT NULL, "hp_step" double precision NOT NULL, "atk_base" double precision NOT NULL, "atk_step" double precision NOT NULL, "def_base" double precision NOT NULL, "def_step" double precision NOT NULL, "spd_base" double precision NOT NULL, "spd_step" double precision NOT NULL, "taunt_base" double precision NOT NULL, "taunt_step" double precision NOT NULL, "crit_rate_base" double precision NOT NULL, "crit_rate_step" double precision NOT NULL, "crit_dmg_base" double precision NOT NULL, "crit_dmg_step" double precision NOT NULL, "character_id" integer, CONSTRAINT "PK_8794b1a98743ad88964f1b91a6f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "relics" ("id" integer NOT NULL, "setId" integer NOT NULL, "name" character varying(150) NOT NULL, "rarity" integer NOT NULL, "type" character varying(50) NOT NULL, "maxLevel" integer NOT NULL, "mainAffixId" integer, "subAffixId" integer, "icon" text NOT NULL, CONSTRAINT "PK_c1692ec7485b73e6d99e9918207" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "light-cones" ("id" integer NOT NULL, "name" character varying(150) NOT NULL, "rarity" integer NOT NULL, "path" character varying(150) NOT NULL, "desc" text NOT NULL, "icon" text NOT NULL, "preview" text NOT NULL, "portrait" text NOT NULL, "skillName" character varying(150), "skillDesc" text, "superimpositions" jsonb NOT NULL DEFAULT '{}', "promotions" jsonb NOT NULL DEFAULT '{}', CONSTRAINT "PK_384af118198dd61227c97e811b5" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "domains" ("id" integer NOT NULL, "name" character varying(200) NOT NULL, "type" character varying(50) NOT NULL, "description" text, "location" character varying(200), "icon" text, CONSTRAINT "PK_05a6b087662191c2ea7f7ddfc4d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "enemies" ("id" integer NOT NULL, "name" character varying(200) NOT NULL, "icon" text, "rank" character varying(20), "weaknesses" text array, "resistances" jsonb, "description" text, CONSTRAINT "PK_4f4889aaaa4e3b73208dfca98aa" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "domain_enemies" ("domain_id" integer NOT NULL, "enemy_id" integer NOT NULL, CONSTRAINT "PK_dcec95d4e88dee9606b1a6906a3" PRIMARY KEY ("domain_id", "enemy_id"))`);
        await queryRunner.query(`CREATE TABLE "domain_items" ("domain_id" integer NOT NULL, "item_id" integer NOT NULL, "min_world_level" integer NOT NULL, "max_world_level" integer, CONSTRAINT "PK_110a98f6469c09aa7036ddfcf70" PRIMARY KEY ("domain_id", "item_id"))`);
        await queryRunner.query(`CREATE TABLE "domain_stages" ("domain_id" integer NOT NULL, "difficulty" integer NOT NULL, "world_level" integer NOT NULL, "enemy_level" integer, "stamina_cost" integer, CONSTRAINT "PK_85e92a83673f69ca4071ba7f8bc" PRIMARY KEY ("domain_id", "difficulty"))`);
        await queryRunner.query(`CREATE TABLE "domain_locations" ("domain_id" integer NOT NULL, "world" character varying(150) NOT NULL, "area" character varying(200) NOT NULL, CONSTRAINT "PK_afa8501621b9c3c5dce2ffb2617" PRIMARY KEY ("domain_id", "world", "area"))`);
        await queryRunner.query(`CREATE TABLE "enemy_items" ("enemy_id" integer NOT NULL, "item_id" integer NOT NULL, CONSTRAINT "PK_7bbe6529fb0904de1393167fe6a" PRIMARY KEY ("enemy_id", "item_id"))`);
        await queryRunner.query(`CREATE TABLE "exp_levels" ("type_id" integer NOT NULL, "level" integer NOT NULL, "exp" integer, CONSTRAINT "PK_f9dd9d666d267768a1801240014" PRIMARY KEY ("type_id", "level"))`);
        await queryRunner.query(`CREATE TABLE "exp_materials" ("item_id" integer NOT NULL, "exp" integer NOT NULL, "type_id" integer NOT NULL, CONSTRAINT "PK_cfae7eaff1f65b126876acc9bb9" PRIMARY KEY ("item_id"))`);
        await queryRunner.query(`ALTER TABLE "character_skills" ADD CONSTRAINT "FK_a427aa019526f37178f804e0625" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "character_skill_trees" ADD CONSTRAINT "FK_2762b2a63e0a7794e9fd0fb4715" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "character_ranks" ADD CONSTRAINT "FK_d3dbb7be4c839986ce0173537f1" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" ADD CONSTRAINT "FK_e0ec0dc2241e752fb5d82c7567d" FOREIGN KEY ("promotion_id") REFERENCES "character_promotions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" ADD CONSTRAINT "FK_8bdba76592ab50ad75ab723bed9" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "character_promotions" ADD CONSTRAINT "FK_e278846ac48fcad3b35b3da6217" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "domain_enemies" ADD CONSTRAINT "FK_f29b41a2a4caa67f915f141591c" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "domain_enemies" ADD CONSTRAINT "FK_ad82ee91e9807af6626ff5aa1d0" FOREIGN KEY ("enemy_id") REFERENCES "enemies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "domain_items" ADD CONSTRAINT "FK_9db34fa1c543f8524d5b31359bf" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "domain_items" ADD CONSTRAINT "FK_fe757ed93ee5f6ce4950bb4cc0b" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "domain_stages" ADD CONSTRAINT "FK_278d7dcbdeb2790b27d9f1d13ae" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "domain_locations" ADD CONSTRAINT "FK_999c937f38bd145866e7a5d377c" FOREIGN KEY ("domain_id") REFERENCES "domains"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enemy_items" ADD CONSTRAINT "FK_514afba3f756f8788a6615c7892" FOREIGN KEY ("enemy_id") REFERENCES "enemies"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "enemy_items" ADD CONSTRAINT "FK_8478ec7d25084bdcaa8308f6d95" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "exp_materials" ADD CONSTRAINT "FK_cfae7eaff1f65b126876acc9bb9" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "exp_materials" DROP CONSTRAINT "FK_cfae7eaff1f65b126876acc9bb9"`);
        await queryRunner.query(`ALTER TABLE "enemy_items" DROP CONSTRAINT "FK_8478ec7d25084bdcaa8308f6d95"`);
        await queryRunner.query(`ALTER TABLE "enemy_items" DROP CONSTRAINT "FK_514afba3f756f8788a6615c7892"`);
        await queryRunner.query(`ALTER TABLE "domain_locations" DROP CONSTRAINT "FK_999c937f38bd145866e7a5d377c"`);
        await queryRunner.query(`ALTER TABLE "domain_stages" DROP CONSTRAINT "FK_278d7dcbdeb2790b27d9f1d13ae"`);
        await queryRunner.query(`ALTER TABLE "domain_items" DROP CONSTRAINT "FK_fe757ed93ee5f6ce4950bb4cc0b"`);
        await queryRunner.query(`ALTER TABLE "domain_items" DROP CONSTRAINT "FK_9db34fa1c543f8524d5b31359bf"`);
        await queryRunner.query(`ALTER TABLE "domain_enemies" DROP CONSTRAINT "FK_ad82ee91e9807af6626ff5aa1d0"`);
        await queryRunner.query(`ALTER TABLE "domain_enemies" DROP CONSTRAINT "FK_f29b41a2a4caa67f915f141591c"`);
        await queryRunner.query(`ALTER TABLE "character_promotions" DROP CONSTRAINT "FK_e278846ac48fcad3b35b3da6217"`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" DROP CONSTRAINT "FK_8bdba76592ab50ad75ab723bed9"`);
        await queryRunner.query(`ALTER TABLE "promotion_materials" DROP CONSTRAINT "FK_e0ec0dc2241e752fb5d82c7567d"`);
        await queryRunner.query(`ALTER TABLE "character_ranks" DROP CONSTRAINT "FK_d3dbb7be4c839986ce0173537f1"`);
        await queryRunner.query(`ALTER TABLE "character_skill_trees" DROP CONSTRAINT "FK_2762b2a63e0a7794e9fd0fb4715"`);
        await queryRunner.query(`ALTER TABLE "character_skills" DROP CONSTRAINT "FK_a427aa019526f37178f804e0625"`);
        await queryRunner.query(`DROP TABLE "exp_materials"`);
        await queryRunner.query(`DROP TABLE "exp_levels"`);
        await queryRunner.query(`DROP TABLE "enemy_items"`);
        await queryRunner.query(`DROP TABLE "domain_locations"`);
        await queryRunner.query(`DROP TABLE "domain_stages"`);
        await queryRunner.query(`DROP TABLE "domain_items"`);
        await queryRunner.query(`DROP TABLE "domain_enemies"`);
        await queryRunner.query(`DROP TABLE "enemies"`);
        await queryRunner.query(`DROP TABLE "domains"`);
        await queryRunner.query(`DROP TABLE "light-cones"`);
        await queryRunner.query(`DROP TABLE "relics"`);
        await queryRunner.query(`DROP TABLE "character_promotions"`);
        await queryRunner.query(`DROP TABLE "promotion_materials"`);
        await queryRunner.query(`DROP TABLE "items"`);
        await queryRunner.query(`DROP TABLE "characters"`);
        await queryRunner.query(`DROP TABLE "character_ranks"`);
        await queryRunner.query(`DROP TABLE "character_skill_trees"`);
        await queryRunner.query(`DROP TABLE "character_skills"`);
    }

}

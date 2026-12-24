import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPatchToCharacterBuilds1798083496075 implements MigrationInterface {
    name = 'AddPatchToCharacterBuilds1798083496075'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Parche en el que se escribió la build. Nullable: las filas existentes quedan sin parche
        await queryRunner.query(`ALTER TABLE "character_builds" ADD "patch" character varying(10)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "character_builds" DROP COLUMN "patch"`);
    }

}

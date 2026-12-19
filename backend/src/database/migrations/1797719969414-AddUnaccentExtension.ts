import type { MigrationInterface, QueryRunner } from 'typeorm';

// Filtros que ignoran tildes (p. ej. el filtro por vía de los conos de luz usa unaccent()).
export class AddUnaccentExtension1797719969414 implements MigrationInterface {
  name = 'AddUnaccentExtension1797719969414';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP EXTENSION IF EXISTS unaccent`);
  }
}

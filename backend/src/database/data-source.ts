import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { dbOptions } from './data-options.js';

// Este archivo lo usa el CLI de TypeORM sobre el código compilado (dist/database).
// Raíz del monorepo y carpeta backend, calculadas desde dist/database o src/database.
const raizMonorepo = join(import.meta.dirname, '..', '..', '..');
const raizBackend = join(import.meta.dirname, '..', '..');

// Mismo orden que ConfigModule en app.module.ts: primero el .env de la raíz y luego el
// de backend. loadEnvFile no pisa variables ya definidas (p. ej. DB_NAME=otra pnpm ...).
for (const ruta of [join(raizMonorepo, '.env'), join(raizBackend, '.env')]) {
  if (existsSync(ruta)) {
    process.loadEnvFile(ruta);
  }
}

export default new DataSource({
  ...dbOptions(),
  // Incluye '*.entities.js' porque character_skills.entities.ts no sigue el sufijo '.entity'.
  entities: [
    join(import.meta.dirname, '..', '**', '*.entity.js'),
    join(import.meta.dirname, '..', '**', '*.entities.js'),
  ],
});

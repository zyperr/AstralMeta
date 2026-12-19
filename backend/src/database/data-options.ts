import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';

export const dbOptions = (
  env: NodeJS.ProcessEnv = process.env,
): DataSourceOptions => ({
  type: 'postgres',
  host: env.DB_HOST,
  port: Number(env.DB_PORT),
  username: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  synchronize: false,
  migrations: [join(import.meta.dirname, 'migrations', '*.js')],
});

import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

// Sin valor por defecto a propósito: estas pruebas escriben claves y no deben
// terminar en el Redis de desarrollo ni darse por buenas sin haber corrido.
if (!process.env.REDIS_TEST_URL?.trim()) {
  throw new Error(
    'Falta REDIS_TEST_URL: apúntala a un Redis descartable, nunca al de desarrollo (ver README)',
  );
}

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.redis-spec.ts'],
  },
});

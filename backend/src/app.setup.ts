import type { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';

function noGuardar(_request: Request, response: Response, next: NextFunction) {
  response.setHeader('Cache-Control', 'no-store');
  next();
}

/**
 * Configuración de la aplicación que comparten `main.ts` y los tests. Se llama
 * antes de `init`, así el middleware queda delante del lector del cuerpo y
 * cubre también sus errores.
 */
export function configurarApp(app: INestApplication): void {
  app.use(['/auth', '/admin'], noGuardar);
  app.use(cookieParser());
  app.enableShutdownHooks();
}

import { applyDecorators } from '@nestjs/common';
import { AceptaApiKey } from './accepts-api-key.decorator.js';
import { Roles } from './roles.decorator.js';

/**
 * Restringe un endpoint a administradores: con sesión de rol `admin`, o con la
 * clave en el header `x-api-key` (scripts como `pnpm sync`). Todo endpoint que
 * escriba datos debe llevarlo.
 */
export const AdminOnly = (): MethodDecorator =>
  applyDecorators(Roles('admin'), AceptaApiKey());

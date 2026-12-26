import { applyDecorators } from '@nestjs/common';
import { AceptaApiKey } from './accepts-api-key.decorator.js';
import { Roles } from './roles.decorator.js';

/**
 * Sesión de rol `admin` o la clave en el header `x-api-key`. Solo para los
 * `POST .../sync` que llaman los scripts.
 */
export const AdminOrApiKey = (): MethodDecorator =>
  applyDecorators(Roles('admin'), AceptaApiKey());

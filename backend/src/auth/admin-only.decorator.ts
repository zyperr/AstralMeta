import { applyDecorators, UseGuards } from '@nestjs/common';
import { AdminApiKeyGuard } from './admin-api-key.guard.js';

/**
 * Restringe un endpoint a administradores. Todo endpoint que escriba datos
 * debe llevarlo; el cliente envía la clave en el header `x-api-key`.
 */
export const AdminOnly = () => applyDecorators(UseGuards(AdminApiKeyGuard));

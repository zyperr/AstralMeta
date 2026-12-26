import { Roles } from './roles.decorator.js';

/**
 * Restringe un endpoint a una sesión con rol `admin`; la API key no sirve.
 * Es la opción por defecto para todo endpoint que escriba datos.
 */
export const AdminOnly = (): MethodDecorator => Roles('admin');

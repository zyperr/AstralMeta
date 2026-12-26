import type { UserRole } from '../users/user.constants.js';

export type UsuarioAutenticado = { id: string; email: string; role: UserRole };
export type Sesion = { jti: string; exp: number };

export type RequestAutenticada = {
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, unknown>;
  user?: UsuarioAutenticado;
  sesion?: Sesion;
  autorizadaPorApiKey?: boolean;
};

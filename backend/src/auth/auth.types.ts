import type { UserRole } from '../users/user.constants.js';

export type UsuarioAutenticado = {
  id: string;
  email: string;
  role: UserRole;
  // NULL solo en admins anteriores a la US-24 (R39).
  username: string | null;
  /** Fecha del borrado definitivo si se pidió borrar la cuenta (R31), en ISO. */
  borradoProgramadoPara: string | null;
};
export type Sesion = { jti: string; exp: number };

export type RequestAutenticada = {
  headers: Record<string, string | string[] | undefined>;
  cookies?: Record<string, unknown>;
  user?: UsuarioAutenticado;
  sesion?: Sesion;
  autorizadaPorApiKey?: boolean;
};

export type Role = "user" | "admin";

/** Respuesta de POST auth/login y GET auth/me. Mantener sincronizado con backend/src/auth. */
export interface AuthUserApi {
  id: string;
  email: string;
  role: Role;
}

/** Usuario que ve la web: solo lo que se muestra o decide permisos. */
export interface AuthUser {
  email: string;
  role: Role;
}

export interface LoginState {
  error: string | null;
  /** Se devuelve para no hacer reescribir el email. La contraseña nunca vuelve. */
  email: string;
}

export interface LogoutState {
  error: string | null;
}

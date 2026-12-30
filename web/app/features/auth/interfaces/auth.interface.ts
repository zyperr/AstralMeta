import type { Role } from "../../../core/utils/access";

/** Resultado de la acción de ingreso; `codigo` lleva al paso del código (R5). La contraseña nunca vuelve. */
export interface LoginResult {
  error: string | null;
  codigo?: "email_no_verificado";
}

export interface LogoutState {
  error: string | null;
}

/** Resultado común de las Server Actions de cuenta. */
export interface ActionResult {
  ok: boolean;
  error: string | null;
  /** Segundos de espera de un 429, para el contador de "Reenviar código". */
  retryAfter?: number;
  /** `codigo` propio de la API (p. ej. `reautenticacion_requerida`). */
  codigo?: string;
}

/** Proveedores externos; sincronizado con OAUTH_PROVIDERS de backend/src/users/user.constants.ts. */
export type OAuthProvider = "google" | "discord";
/** `confirmar`: volver a ingresar con el proveedor antes de borrar la cuenta (T6, R29). */
export type OAuthMode = "ingresar" | "vincular" | "confirmar";

/** Respuesta de POST auth/oauth/:provider/start (backend/src/oauth/oauth.service.ts). */
export interface OAuthStartApi {
  url: string;
  vinculo: string;
}

/** Respuesta 200 de POST auth/oauth/:provider/callback. */
export type OAuthCallbackApi =
  | { resultado: "sesion" }
  | { resultado: "vinculado" }
  | { resultado: "confirmado" }
  | { resultado: "elegir_usuario"; pendiente: string };

/** Errores de la API con código propio: `{ message, codigo }`. */
export interface OAuthErrorApi {
  message?: unknown;
  codigo?: unknown;
}

/** GET auth/me y respuesta del login (backend/src/auth/auth.types.ts, UsuarioAutenticado). */
export interface SessionUserApi {
  id: string;
  email: string;
  role: Role;
  username: string | null;
  borradoProgramadoPara: string | null;
}

/** Lo que muestra el encabezado. */
export interface SessionUser {
  email: string;
  role: Role;
  /** null solo en admins anteriores a la US-24 (R39). */
  username: string | null;
  borradoProgramadoPara: string | null;
}

export type AccountMenuItem =
  | { kind: "link"; href: string; label: string }
  | { kind: "logout"; label: string };

/** GET account (backend/src/cuenta/cuenta.service.ts, VistaCuenta). Fechas en ISO. */
export interface AccountApi {
  email: string;
  username: string | null;
  tienePassword: boolean;
  metodos: string[];
  usernameCambiableDesde: string | null;
  borradoProgramadoPara: string | null;
  /** Esta sesión confirmó su identidad en los últimos 10 minutos (B-004). */
  identidadConfirmada: boolean;
}

/** Modelo de `/cuenta`. */
export interface Account {
  email: string;
  username: string | null;
  hasPassword: boolean;
  providers: OAuthProvider[];
  /** ISO; solo si todavía no se puede cambiar el nombre (R10). */
  usernameLockedUntil: string | null;
  /** ISO del borrado definitivo, si se pidió borrar la cuenta (R31). */
  deletionDate: string | null;
  /** Esta sesión confirmó su identidad hace menos de 10 minutos: puede vincular o quitar métodos. */
  identityConfirmed: boolean;
}

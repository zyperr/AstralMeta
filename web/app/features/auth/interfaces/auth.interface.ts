export interface LoginState {
  error: string | null;
  /** Se devuelve para no hacer reescribir el email. La contraseña nunca vuelve. */
  email: string;
}

export interface LogoutState {
  error: string | null;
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

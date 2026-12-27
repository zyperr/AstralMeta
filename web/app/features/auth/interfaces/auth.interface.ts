export interface LoginState {
  error: string | null;
  /** Se devuelve para no hacer reescribir el email. La contraseña nunca vuelve. */
  email: string;
}

export interface LogoutState {
  error: string | null;
}

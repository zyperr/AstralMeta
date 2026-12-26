const UNAVAILABLE = "El servicio no está disponible. Inténtalo de nuevo en unos minutos.";

function waitText(retryAfter: string | null): string {
  const value = retryAfter?.trim() ?? "";
  const seconds = /^\d+$/.test(value) ? Number(value) : 0;
  if (seconds <= 0) return "en unos segundos";
  return seconds === 1 ? "en 1 segundo" : `en ${seconds} segundos`;
}

/** Mensaje de un inicio de sesión fallido; `status` null es API sin respuesta. */
export function loginErrorMessage(status: number | null, retryAfter: string | null): string {
  switch (status) {
    case 400:
      return "Revisa el formato del email y la contraseña.";
    case 401:
      return "Email o contraseña incorrectos";
    case 429:
      return `Demasiados intentos. Inténtalo de nuevo ${waitText(retryAfter)}.`;
    default:
      return UNAVAILABLE;
  }
}

/** No se pudo comprobar la sesión. La atrapa app/admin/error.tsx. */
export class ServiceUnavailableError extends Error {
  constructor() {
    super("No se pudo comprobar la sesión.");
    this.name = "ServiceUnavailableError";
  }
}

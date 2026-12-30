import type { NoticeTone } from "../../../core/components/Notice";
import type { OAuthProvider } from "../interfaces/auth.interface";

export type { NoticeTone };

export const UNAVAILABLE = "El servicio no está disponible. Probá de nuevo en unos minutos.";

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
      return "Revisá el formato del email y la contraseña.";
    case 401:
      return "Email o contraseña incorrectos";
    case 429:
      return `Demasiados intentos. Probá de nuevo ${waitText(retryAfter)}.`;
    default:
      return UNAVAILABLE;
  }
}

/** `message` de un error de la API si es un texto para mostrar (no la lista de validación). */
export function apiMessage(body: unknown): string | null {
  const message = (body as { message?: unknown } | null | undefined)?.message;
  return typeof message === "string" && message.trim() !== "" ? message : null;
}

/** `codigo` propio de un error de la API (`{ message, codigo }`), o null. */
export function apiCode(body: unknown): string | null {
  const codigo = (body as { codigo?: unknown } | null | undefined)?.codigo;
  return typeof codigo === "string" ? codigo : null;
}

/**
 * Mensaje para el usuario de una respuesta fallida. Los 4xx de la API ya traen textos en español
 * pensados para mostrar; un 5xx o la API sin respuesta nunca muestran su detalle.
 */
export function apiErrorMessage(
  res: { status: number | null; body: unknown; retryAfter: string | null },
  fallback: string = UNAVAILABLE,
): string {
  const { status, body, retryAfter } = res;
  if (status === null || status >= 500) return UNAVAILABLE;
  if (status === 429) return apiMessage(body) ?? `Demasiados intentos. Probá de nuevo ${waitText(retryAfter)}.`;
  if (status >= 400) return apiMessage(body) ?? fallback;
  return fallback;
}

const PROVIDER_NAMES: Record<OAuthProvider, string> = { google: "Google", discord: "Discord" };

export function providerName(provider: string | null | undefined): string | null {
  return provider && Object.hasOwn(PROVIDER_NAMES, provider)
    ? PROVIDER_NAMES[provider as OAuthProvider]
    : null;
}

export interface Notice {
  tone: NoticeTone;
  text: string;
}

const error = (text: string): Notice => ({ tone: "error", text });

/**
 * Mensaje de `/ingresar?error=<codigo>&proveedor=<p>`: los códigos que emiten los route handlers de
 * OAuth (`oauthErrorCode`) y los `codigo` de backend/src/oauth/oauth.constants.ts.
 */
export function oauthNotice(
  codigo: string | null | undefined,
  proveedor: string | null | undefined,
): Notice | null {
  if (!codigo) return null;
  const known = providerName(proveedor);
  const nombre = known ?? "Google o Discord";

  switch (codigo) {
    case "cancelado":
      return { tone: "info", text: "Cancelaste el ingreso con el proveedor. Podés probar de nuevo." };
    case "oauth_invalido":
      return error("El ingreso con el proveedor venció o no es válido. Probá de nuevo.");
    case "no_disponible":
      return error(UNAVAILABLE);
    case "demasiados_intentos":
      return error("Demasiados intentos. Probá de nuevo en unos segundos.");
    case "email_no_verificado_proveedor":
      return error(`Tu email no está verificado en ${nombre}. Verificalo ahí y probá de nuevo.`);
    case "admin_sin_oauth":
      return error("Las cuentas de administrador ingresan solo con email y contraseña.");
    case "cuenta_inactiva":
      return error("Esta cuenta está desactivada.");
    case "identidad_en_otra_cuenta":
      return error("Ese método ya está vinculado a otra cuenta.");
    case "proveedor_ya_vinculado":
      return error(`Tu cuenta ya tiene vinculada otra cuenta de ${nombre}.`);
    case "reautenticacion_requerida":
      return error("Confirmá que sos vos para hacer este cambio.");
    case "reautenticacion_invalida":
      return error(`Esa cuenta de ${nombre} no está vinculada a tu cuenta.`);
    case "email_existente":
      return error(`Ya existe una cuenta con ese email. Ingresá y vinculá ${nombre} desde tu cuenta.`);
    case "proveedor_no_disponible":
      return error(
        `El ingreso con ${known ?? "el proveedor"} no está disponible en este momento. Probá de nuevo en unos minutos.`,
      );
    default:
      return error("No pudimos completar el ingreso con el proveedor. Probá de nuevo.");
  }
}

/** `dd/mm/aaaa` en UTC, como los emails de la API; null si no es una fecha. */
export function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Avisos de `/ingresar?aviso=`: los dejan el restablecimiento de contraseña y el borrado. */
export function loginNotice(aviso: string | null | undefined, fecha: string | null | undefined): Notice | null {
  switch (aviso) {
    case "contrasena_cambiada":
      return { tone: "ok", text: "Guardamos tu contraseña nueva. Ingresá con ella." };
    case "borrado": {
      const dia = formatDate(fecha);
      return {
        tone: "info",
        text: dia
          ? `Tu cuenta se borra el ${dia}. Si ingresás antes de esa fecha, podés cancelar el borrado.`
          : "Tu cuenta quedó programada para borrarse en 14 días. Si ingresás antes, podés cancelar el borrado.",
      };
    }
    default:
      return null;
  }
}

/** Avisos de `/cuenta` al volver de Google o Discord. */
export function accountNotice(params: {
  vinculado?: string | null;
  confirmado?: string | null;
  error?: string | null;
  proveedor?: string | null;
}): Notice | null {
  if (params.error) return oauthNotice(params.error, params.proveedor);
  const vinculado = providerName(params.vinculado);
  if (vinculado) return { tone: "ok", text: `Vinculaste ${vinculado}. Ya podés ingresar con él.` };
  const confirmado = providerName(params.confirmado);
  if (confirmado) {
    return {
      tone: "ok",
      text: `Confirmaste que sos vos con ${confirmado}. Tenés 10 minutos para hacer el cambio o borrar la cuenta.`,
    };
  }
  return null;
}

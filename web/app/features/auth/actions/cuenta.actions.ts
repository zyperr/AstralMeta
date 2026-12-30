"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionToken } from "../../../core/services/session.service";
import { clearedCookie, issuedCookie } from "../../../core/utils/session-cookie";
import type { ActionResult } from "../interfaces/auth.interface";
import {
  type ApiResult,
  requestAccountPasswordCode,
  requestCancelDeletion,
  requestChangePassword,
  requestChangeUsername,
  requestConfirmIdentity,
  requestDeleteAccount,
  requestRemoveIdentity,
  requestRemovePassword,
} from "../services/auth-api.service";
import { UNAVAILABLE, apiCode, apiErrorMessage, apiMessage } from "../utils/auth.errors";
import { formText } from "../utils/form-data";
import { isOAuthProvider } from "../utils/oauth";
import { passwordProblem } from "../utils/registro.flow";

// Toda acción de /cuenta exige la sesión: se puede invocar con un POST directo.

const OK: ActionResult = { ok: true, error: null };
const LOGIN = "/ingresar?next=/cuenta";
/** 401 de la contraseña actual incorrecta (backend/src/cuenta/cuenta.constants.ts): no es la sesión (L17). */
const WRONG_PASSWORD = "La contraseña es incorrecta.";

async function sessionToken(): Promise<string> {
  const token = await getSessionToken();
  if (!token) redirect(LOGIN);
  return token;
}

/** Traduce un fallo; un 401 que no es de la contraseña es la sesión vencida. */
function failure(res: ApiResult): ActionResult {
  if (res.status === 401) {
    if (apiMessage(res.body) === WRONG_PASSWORD) return { ok: false, error: WRONG_PASSWORD };
    redirect(LOGIN);
  }
  const result: ActionResult = { ok: false, error: apiErrorMessage(res) };
  const seconds = Number(res.retryAfter?.trim());
  if (res.status === 429 && Number.isInteger(seconds) && seconds > 0) result.retryAfter = seconds;
  const codigo = apiCode(res.body);
  if (codigo) result.codigo = codigo;
  return result;
}

function done(res: ApiResult, expected: number): ActionResult {
  if (res.status !== expected) return failure(res);
  refresh();
  return OK;
}

/** Nombre de usuario (R10): la regla de 30 días la decide la API. */
export async function changeUsernameAction(formData: FormData): Promise<ActionResult> {
  const token = await sessionToken();
  const username = formText(formData, "username").trim();
  if (!username) return { ok: false, error: "Escribí el nombre de usuario nuevo." };
  return done(await requestChangeUsername(token, username), 200);
}

/**
 * Confirma con la contraseña que esta sesión es la dueña de la cuenta (B-004): la API deja una marca de
 * 10 minutos que piden vincular y quitar métodos. Con `refresh` la página vuelve a leer `identidadConfirmada`;
 * con `salir` no se refresca, porque la página navega enseguida al proveedor y cortaría esa respuesta.
 */
export async function confirmIdentityAction(formData: FormData): Promise<ActionResult> {
  const token = await sessionToken();
  const password = formText(formData, "password");
  if (!password) return { ok: false, error: "Ingresá tu contraseña actual." };
  const res = await requestConfirmIdentity(token, password);
  if (formData.has("salir")) return res.status === 204 ? OK : failure(res);
  return done(res, 204);
}

/** Código por email para crear la contraseña de una cuenta que no tiene (R28). */
export async function requestPasswordCodeAction(): Promise<ActionResult> {
  const token = await sessionToken();
  const res = await requestAccountPasswordCode(token);
  return res.status === 202 ? OK : failure(res);
}

/** Cambia o crea la contraseña; la API re-emite la cookie de esta sesión y cierra las demás (R28). */
export async function changePasswordAction(formData: FormData): Promise<ActionResult> {
  const token = await sessionToken();
  const actual = formText(formData, "actual");
  const codigo = formText(formData, "codigo").trim();
  const nueva = formText(formData, "nueva");
  const problem = passwordProblem(nueva);
  if (problem) return { ok: false, error: problem };
  if (!actual && !codigo) return { ok: false, error: "Ingresá tu contraseña actual." };

  const res = await requestChangePassword(token, actual ? { actual, nueva } : { codigo, nueva });
  if (res.status !== 204) return failure(res);
  // Sin la cookie nueva, esta sesión también quedaría cerrada.
  if (res.session) (await cookies()).set(issuedCookie(res.session.token, res.session.maxAge));
  return OK;
}

export async function removePasswordAction(): Promise<ActionResult> {
  const token = await sessionToken();
  return done(await requestRemovePassword(token), 204);
}

export async function removeIdentityAction(formData: FormData): Promise<ActionResult> {
  const token = await sessionToken();
  const provider = formText(formData, "provider");
  if (!isOAuthProvider(provider)) return { ok: false, error: "Ese método de acceso no existe." };
  return done(await requestRemoveIdentity(token, provider), 204);
}

/** Programa el borrado (R29, R30): la API cierra todas las sesiones, así que se borra la cookie. */
export async function deleteAccountAction(formData: FormData): Promise<ActionResult> {
  const token = await sessionToken();
  const username = formText(formData, "username").trim();
  const password = formText(formData, "password");
  if (!username) return { ok: false, error: "Escribí tu nombre de usuario para confirmar." };

  const res = await requestDeleteAccount(token, password ? { username, password } : { username });
  if (res.status !== 200) return failure(res);

  (await cookies()).set(clearedCookie());
  const fecha = (res.body as { borradoProgramadoPara?: unknown } | undefined)?.borradoProgramadoPara;
  const query = new URLSearchParams({ aviso: "borrado" });
  if (typeof fecha === "string") query.set("fecha", fecha);
  redirect(`/ingresar?${query}`);
}

export async function cancelDeletionAction(): Promise<ActionResult> {
  const token = await sessionToken();
  const res = await requestCancelDeletion(token);
  if (res.status === null) return { ok: false, error: UNAVAILABLE };
  return done(res, 204);
}

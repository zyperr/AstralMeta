"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { issuedCookie } from "../../../core/utils/session-cookie";
import type { ActionResult } from "../interfaces/auth.interface";
import {
  type ApiResult,
  requestForgotPassword,
  requestOAuthComplete,
  requestRegister,
  requestResendCode,
  requestResetPassword,
  requestVerifyEmail,
} from "../services/auth-api.service";
import { UNAVAILABLE, apiCode, apiErrorMessage } from "../utils/auth.errors";
import { formText } from "../utils/form-data";
import { PENDIENTE_COOKIE, isRandomValue, pendienteCookie } from "../utils/oauth";
import { isCode, passwordProblem, postLoginPath } from "../utils/registro.flow";

// Reciben FormData: Next registra en desarrollo los argumentos de las acciones y un FormData se
// imprime como {}. La contraseña viaja solo en register, verify-email y password/reset.

const OK: ActionResult = { ok: true, error: null };
const CODE_SHAPE = "Ingresá los 6 dígitos del código.";
const PENDIENTE_VENCIDO =
  "Pasaron más de 15 minutos o ya usaste este ingreso. Volvé a ingresar con Google o Discord.";

function failure(res: ApiResult, fallback?: string): ActionResult {
  const result: ActionResult = { ok: false, error: apiErrorMessage(res, fallback) };
  const seconds = Number(res.retryAfter?.trim());
  if (res.status === 429 && Number.isInteger(seconds) && seconds > 0) result.retryAfter = seconds;
  return result;
}

/** Paso 1 del registro (R1, R6): siempre "Te enviamos un código" si la API lo acepta. */
export async function registerAction(formData: FormData): Promise<ActionResult> {
  const email = formText(formData, "email").trim();
  const username = formText(formData, "username").trim();
  const password = formText(formData, "password");
  if (!email || !username || !password) {
    return { ok: false, error: "Completá el email, el nombre de usuario y la contraseña." };
  }

  const res = await requestRegister({ email, username, password }, await headers());
  return res.status === 202 ? OK : failure(res, "Revisá los datos e intentá de nuevo.");
}

/**
 * Paso 2 (R2, R7): código, contraseña y nombre, que queda reservado recién acá (R6); al verificar,
 * abre sesión como el login. Un 409 (nombre tomado) no gasta el código.
 */
export async function verifyEmailAction(formData: FormData): Promise<ActionResult> {
  const email = formText(formData, "email").trim();
  const codigo = formText(formData, "codigo").trim();
  const password = formText(formData, "password");
  const username = formText(formData, "username").trim();
  if (!isCode(codigo)) return { ok: false, error: CODE_SHAPE };
  if (!email || !password) return { ok: false, error: "Volvé al paso anterior y completá tus datos." };
  if (!username) return { ok: false, error: "Elegí un nombre de usuario." };

  const res = await requestVerifyEmail({ email, codigo, password, username }, await headers());
  if (res.status === 409) return { ...failure(res), codigo: "username_en_uso" };
  if (res.status !== 200 || !res.session) {
    return res.status === 200 ? { ok: false, error: UNAVAILABLE } : failure(res, CODE_SHAPE);
  }

  (await cookies()).set(issuedCookie(res.session.token, res.session.maxAge));
  redirect(postLoginPath({ next: formData.get("next"), borradoProgramadoPara: null }));
}

/** Reenvío del código (R4). Solo el email: la contraseña no sale del formulario. */
export async function resendCodeAction(formData: FormData): Promise<ActionResult> {
  const email = formText(formData, "email").trim();
  if (!email) return { ok: false, error: "Ingresá tu email." };
  const res = await requestResendCode(email, await headers());
  return res.status === 202 ? OK : failure(res);
}

/** "Olvidé mi contraseña" (R22): misma respuesta exista o no la cuenta. */
export async function forgotPasswordAction(formData: FormData): Promise<ActionResult> {
  const email = formText(formData, "email").trim();
  if (!email) return { ok: false, error: "Ingresá tu email." };
  const res = await requestForgotPassword(email, await headers());
  return res.status === 202 ? OK : failure(res);
}

/** Contraseña nueva con el código (R23, R24). Sin sesión: se vuelve a ingresar. */
export async function resetPasswordAction(formData: FormData): Promise<ActionResult> {
  const email = formText(formData, "email").trim();
  const codigo = formText(formData, "codigo").trim();
  const password = formText(formData, "password");
  if (!isCode(codigo)) return { ok: false, error: CODE_SHAPE };
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem };
  if (!email) return { ok: false, error: "Ingresá tu email." };

  const res = await requestResetPassword({ email, codigo, password }, await headers());
  if (res.status !== 204) return failure(res, CODE_SHAPE);
  redirect("/ingresar?aviso=contrasena_cambiada");
}

/** Elige el nombre tras el primer ingreso con Google o Discord (R17); lee el pendiente de su cookie. */
export async function completeOAuthAction(formData: FormData): Promise<ActionResult> {
  const store = await cookies();
  const pendiente = store.get(PENDIENTE_COOKIE)?.value;
  if (!isRandomValue(pendiente)) {
    return { ok: false, error: PENDIENTE_VENCIDO, codigo: "oauth_invalido" };
  }
  const username = formText(formData, "username").trim();
  if (!username) return { ok: false, error: "Elegí un nombre de usuario." };

  const res = await requestOAuthComplete({ pendiente, username }, await headers());
  const codigo = apiCode(res.body);
  const clearPendiente = () => store.set({ ...pendienteCookie(""), maxAge: 0 });

  if (res.status === 200 && res.session) {
    clearPendiente();
    store.set(issuedCookie(res.session.token, res.session.maxAge));
    redirect("/");
  }
  // El pendiente ya no sirve: vencido, usado o con una cuenta verificada con ese email.
  if (codigo === "oauth_invalido") {
    clearPendiente();
    return { ok: false, error: PENDIENTE_VENCIDO, codigo };
  }
  if (codigo === "email_existente") {
    clearPendiente();
    return { ...failure(res), codigo };
  }
  return res.status === 200 ? { ok: false, error: UNAVAILABLE } : failure(res);
}

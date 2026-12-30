"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  clearedCookie,
  isTokenShape,
  issuedCookie,
} from "../../../core/utils/session-cookie";
import type { LoginResult, LogoutState } from "../interfaces/auth.interface";
import { requestLogin, requestLogout } from "../services/auth-api.service";
import { apiCode, apiMessage, loginErrorMessage } from "../utils/auth.errors";
import { formText } from "../utils/form-data";
import { postLoginPath } from "../utils/registro.flow";

// Las acciones reciben FormData a propósito: en desarrollo Next registra los argumentos de las
// acciones, y un FormData se imprime como {}, así que la contraseña no queda en la consola.

/** Ingreso con email y contraseña para jugadores y administradores (R19, R20). */
export async function loginAction(formData: FormData): Promise<LoginResult> {
  const email = formText(formData, "email").trim();
  const password = formText(formData, "password");
  if (!email || !password) return { error: "Ingresá tu email y tu contraseña." };

  const recordar = formData.get("recordar") === "on";
  const res = await requestLogin({ email, password, recordar }, await headers());

  // R5: solo con la contraseña correcta; lleva al paso del código.
  if (res.status === 403 && apiCode(res.body) === "email_no_verificado") {
    return {
      error: apiMessage(res.body) ?? "Tenés que verificar tu email antes de ingresar.",
      codigo: "email_no_verificado",
    };
  }
  if (res.status !== 200 || !res.session) {
    // Un 200 sin cookie utilizable es una falla de la API, no de las credenciales.
    return { error: loginErrorMessage(res.status === 200 || res.status === 403 ? null : res.status, res.retryAfter) };
  }

  (await cookies()).set(issuedCookie(res.session.token, res.session.maxAge));
  const borrado = (res.body as { borradoProgramadoPara?: unknown } | undefined)?.borradoProgramadoPara;
  redirect(
    postLoginPath({
      next: formData.get("next"),
      borradoProgramadoPara: typeof borrado === "string" ? borrado : null,
    }),
  );
}

// No usa requireAdmin a propósito: un rol user también tiene que poder salir, y la API valida el token.
export async function logoutAction(): Promise<LogoutState> {
  const store = await cookies();
  const cookie = store.get(SESSION_COOKIE);
  if (cookie) {
    if (isTokenShape(cookie.value)) {
      const status = await requestLogout(cookie.value);
      // Si la API no anuló el token, borrar la cookie daría por cerrada una sesión que sigue viva.
      if (status !== 204 && status !== 401) {
        return {
          error: "No se pudo cerrar la sesión y sigue activa. Probá de nuevo en unos minutos.",
        };
      }
    }
    store.set(clearedCookie());
  }
  redirect("/");
}

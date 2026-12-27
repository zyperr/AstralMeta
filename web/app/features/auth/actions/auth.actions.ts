"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_COOKIE,
  clearedCookie,
  isTokenShape,
  issuedCookie,
} from "../../../core/utils/session-cookie";
import type { LoginState, LogoutState } from "../interfaces/auth.interface";
import { requestLogin, requestLogout } from "../services/auth-api.service";
import { loginErrorMessage } from "../utils/auth.errors";

// Recibe FormData a propósito: en desarrollo Next registra los argumentos de las acciones, y un
// FormData se imprime como {}, así que la contraseña no queda en la consola.
export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawEmail = formData.get("email");
  const password = formData.get("password");
  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  if (!email || typeof password !== "string" || !password) {
    return { error: "Ingresa tu email y tu contraseña.", email };
  }

  const { status, retryAfter, session } = await requestLogin({ email, password }, await headers());
  if (status !== 200 || !session) {
    // Un 200 sin cookie utilizable es una falla de la API, no de las credenciales.
    return { error: loginErrorMessage(status === 200 ? null : status, retryAfter), email };
  }

  (await cookies()).set(issuedCookie(session.token, session.maxAge));
  redirect("/admin");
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
          error:
            "No se pudo cerrar la sesión y sigue activa. Inténtalo de nuevo en unos minutos.",
        };
      }
    }
    store.set(clearedCookie());
  }
  redirect("/admin/login");
}

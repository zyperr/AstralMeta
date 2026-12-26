export const SESSION_COOKIE = "access_token";
const MAX_TOKEN_LENGTH = 4096;

// Emitir y borrar salen de acá: si los atributos difieren, el navegador puede conservar la cookie.
function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  } as const;
}

export function issuedCookie(token: string, maxAge: number) {
  return { name: SESSION_COOKIE, value: token, ...cookieOptions(), maxAge };
}

export function clearedCookie() {
  return { name: SESSION_COOKIE, value: "", ...cookieOptions(), maxAge: 0 };
}

/** El token se concatena en el header Cookie: nada que pueda añadir otra cookie u otro header. */
export function isTokenShape(value: string): boolean {
  return value.length <= MAX_TOKEN_LENGTH && /^[A-Za-z0-9._~-]+$/.test(value);
}

/** Extrae la sesión de los Set-Cookie del backend; null si no hay una utilizable. */
export function parseSessionCookie(setCookies: string[]): { token: string; maxAge: number } | null {
  for (const setCookie of setCookies) {
    const [pair, ...attributes] = setCookie.split(";");
    const separator = pair.indexOf("=");
    if (separator === -1 || pair.slice(0, separator).trim() !== SESSION_COOKIE) continue;

    const token = pair.slice(separator + 1).trim();
    const maxAge = attributes
      .map((attribute) => /^\s*max-age\s*=\s*(\d+)\s*$/i.exec(attribute)?.[1])
      .find((value) => value !== undefined);
    if (isTokenShape(token) && Number(maxAge) > 0) return { token, maxAge: Number(maxAge) };
  }
  return null;
}

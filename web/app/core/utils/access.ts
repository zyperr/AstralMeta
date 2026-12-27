export type Role = "user" | "admin";

/** Respuesta de POST auth/login y GET auth/me. Mantener sincronizado con backend/src/auth. */
export interface AuthUserApi {
  id: string;
  email: string;
  role: Role;
}

/** Usuario que ve la web: solo lo que se muestra o decide permisos. */
export interface AuthUser {
  email: string;
  role: Role;
}

export type Access =
  | { status: "admin"; user: AuthUser }
  | { status: "denied"; user: AuthUser }
  | { status: "anonymous" }
  | { status: "unavailable" };

function isAuthUserApi(body: unknown): body is AuthUserApi {
  if (typeof body !== "object" || body === null) return false;
  const { id, email, role } = body as Record<string, unknown>;
  return (
    typeof id === "string" &&
    typeof email === "string" &&
    email !== "" &&
    (role === "user" || role === "admin")
  );
}

/** Traduce la respuesta de GET auth/me. Ante la duda, "unavailable": ni admin ni anónimo. */
export function decideAccess({ status, body }: { status: number | null; body: unknown }): Access {
  if (status === 401) return { status: "anonymous" };
  if (status !== 200 || !isAuthUserApi(body)) return { status: "unavailable" };

  const user = { email: body.email, role: body.role };
  return { status: body.role === "admin" ? "admin" : "denied", user };
}

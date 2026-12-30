import { ROUTES } from "../../../core/utils/routes";
import type {
  Account,
  AccountMenuItem,
  OAuthProvider,
  SessionUser,
} from "../interfaces/auth.interface";

/** Único lugar que conoce el formato de GET /account y GET /auth/me. */

const PROVIDERS: readonly string[] = ["google", "discord"] satisfies OAuthProvider[];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const optionalString = (value: unknown): value is string | null =>
  value === null || typeof value === "string";

function futureIso(value: unknown, now: Date): string | null {
  if (typeof value !== "string") return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time > now.getTime() ? value : null;
}

/** GET /account → modelo de `/cuenta`; null si el cuerpo no se reconoce. */
export function toAccount(body: unknown, now: Date = new Date()): Account | null {
  if (!isRecord(body)) return null;
  const { email, username, tienePassword, metodos, usernameCambiableDesde, borradoProgramadoPara, identidadConfirmada } =
    body;
  if (
    typeof email !== "string" ||
    email === "" ||
    !optionalString(username) ||
    typeof tienePassword !== "boolean" ||
    !Array.isArray(metodos) ||
    !optionalString(borradoProgramadoPara)
  ) {
    return null;
  }

  const providers = metodos.filter((metodo): metodo is OAuthProvider => {
    const known = typeof metodo === "string" && PROVIDERS.includes(metodo);
    if (!known) console.warn(`Método de acceso desconocido en /account: ${String(metodo)}`);
    return known;
  });

  return {
    email,
    username,
    hasPassword: tienePassword,
    providers,
    usernameLockedUntil: futureIso(usernameCambiableDesde, now),
    deletionDate: borradoProgramadoPara,
    // Un campo que falta no habilita nada: el paso de confirmación sale y la API decide.
    identityConfirmed: identidadConfirmada === true,
  };
}

/** GET /auth/me → lo que muestra el encabezado (sin el id). */
export function toSessionUser(body: unknown): SessionUser | null {
  if (!isRecord(body)) return null;
  const { email, role, username, borradoProgramadoPara } = body;
  if (typeof email !== "string" || email === "" || (role !== "user" && role !== "admin")) return null;
  return {
    email,
    role,
    username: typeof username === "string" && username ? username : null,
    borradoProgramadoPara: typeof borradoProgramadoPara === "string" ? borradoProgramadoPara : null,
  };
}

/** Menú de la cuenta en el encabezado: los admins también ven el panel. */
export function accountMenuItems(user: SessionUser): AccountMenuItem[] {
  return [
    ...(user.role === "admin" ? [{ kind: "link", href: "/admin", label: "Panel" } as const] : []),
    { kind: "link", href: ROUTES.misPersonajes, label: "Mis personajes" },
    { kind: "link", href: "/cuenta", label: "Mi cuenta" },
    { kind: "logout", label: "Cerrar sesión" },
  ];
}

/** Borrar una cuenta sin contraseña pide confirmar con el proveedor, salvo que esta sesión ya lo haya hecho (R29). */
export const needsProviderConfirmation = (
  account: Pick<Account, "hasPassword" | "identityConfirmed">,
  expired: boolean,
): boolean => !account.hasPassword && (expired || !account.identityConfirmed);

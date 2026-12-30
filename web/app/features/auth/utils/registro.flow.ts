/** Lógica pura de los formularios de cuenta (registro, código, nombre de usuario y destino tras ingresar). */

export const RESEND_COOLDOWN_SECONDS = 60;
export const CODE_LENGTH = 6;

/** Reglas de backend/src/users/utils/username.ts (R8). Los reservados (R9) los responde la API. */
const USERNAME_MIN = 3;
const USERNAME_MAX = 20;
const USERNAME_CHARS = /^[a-z0-9_-]+$/;

/** Reglas de backend/src/users/password.service.ts (R1). */
const PASSWORD_MIN = 12;
const PASSWORD_MAX_BYTES = 72;

/** Segundos que faltan para poder pedir otro código; 0 si ya se puede. */
export function cooldownLeft(
  startedAt: number | null,
  now: number,
  seconds: number = RESEND_COOLDOWN_SECONDS,
): number {
  if (startedAt === null) return 0;
  const left = seconds * 1000 - (now - startedAt);
  return left > 0 ? Math.ceil(left / 1000) : 0;
}

export const sanitizeCode = (value: string) => value.replace(/\D/g, "").slice(0, CODE_LENGTH);
export const isCode = (value: string) => /^\d{6}$/.test(value);

export const normalizeUsername = (raw: string) => raw.trim().toLowerCase();

export function localUsernameProblem(raw: string): string | null {
  const name = normalizeUsername(raw);
  if (name.length < USERNAME_MIN || name.length > USERNAME_MAX) {
    return `El nombre de usuario debe tener entre ${USERNAME_MIN} y ${USERNAME_MAX} caracteres`;
  }
  if (!USERNAME_CHARS.test(name)) return "El nombre de usuario solo admite letras, números, _ y -";
  return null;
}

interface PasswordRule {
  id: "largo" | "mayuscula" | "numero" | "especial";
  label: string;
  ok: boolean;
}

/** Requisitos de una contraseña nueva, para mostrarlos mientras se escribe. */
export function passwordRules(password: string): PasswordRule[] {
  return [
    { id: "largo", label: `${PASSWORD_MIN} caracteres o más`, ok: [...password].length >= PASSWORD_MIN },
    { id: "mayuscula", label: "Una mayúscula", ok: /\p{Lu}/u.test(password) },
    { id: "numero", label: "Un número", ok: /\p{Nd}/u.test(password) },
    // Ni los espacios ni la tilde suelta de una letra (\p{M}) son un carácter especial.
    { id: "especial", label: "Un carácter especial", ok: /[^\p{L}\p{M}\p{N}\s]/u.test(password) },
  ];
}

export type PasswordStrength = "debil" | "aceptable" | "fuerte";

/** Estimación orientativa: pesan los requisitos, el largo y la variedad. Solo los requisitos bloquean el envío. */
export function passwordStrength(password: string): PasswordStrength | null {
  if (!password) return null;
  const distinct = new Set(password.toLowerCase()).size;
  if (distinct < 6 || passwordRules(password).some((rule) => !rule.ok)) return "debil";
  return [...password].length >= 16 && distinct >= 10 ? "fuerte" : "aceptable";
}

const joinList = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items.at(-1)}`;

export function passwordProblem(password: string): string | null {
  const length = [...password].length;
  if (length < PASSWORD_MIN) return `Mínimo ${PASSWORD_MIN} caracteres (llevás ${length}).`;
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return `La contraseña no puede superar los ${PASSWORD_MAX_BYTES} bytes (los acentos y los emojis ocupan más de uno).`;
  }
  const missing = passwordRules(password).filter((rule) => !rule.ok);
  if (missing.length > 0) {
    return `A la contraseña le falta ${joinList(missing.map((rule) => rule.label.toLowerCase()))}.`;
  }
  return null;
}

export const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+$/.test(value.trim());

/** Nombre que la API rechazó con 409 al verificar. */
export interface NombreRechazado {
  nombre: string;
  motivo: string;
}

/**
 * Error del nombre en el paso del código: el problema de formato tras intentar enviar o, mientras
 * siga escrito el nombre rechazado, el motivo de la API.
 */
export function usernameSubmitError(
  username: string,
  intentado: boolean,
  rechazado: NombreRechazado | null,
): string | null {
  const local = intentado ? localUsernameProblem(username) : null;
  if (local) return local;
  return rechazado?.nombre === normalizeUsername(username) ? rechazado.motivo : null;
}

/** Estado de la consulta de disponibilidad del nombre (R11). */
export type Availability =
  | { estado: "vacio" }
  | { estado: "actual" }
  | { estado: "invalido"; motivo: string }
  | { estado: "comprobando" }
  | { estado: "libre" }
  | { estado: "tomado"; motivo: string }
  | { estado: "error"; motivo: string };

/** Lo que se sabe sin consultar la API; "comprobando" si hace falta preguntarle. */
export function initialAvailability(raw: string, current?: string | null): Availability {
  const name = normalizeUsername(raw);
  if (!name) return { estado: "vacio" };
  if (current && name === current) return { estado: "actual" };
  const motivo = localUsernameProblem(name);
  return motivo ? { estado: "invalido", motivo } : { estado: "comprobando" };
}

const CHECK_FAILED = "No pudimos comprobar el nombre. Podés continuar igual.";

/** Traduce GET /auth/username-available (`{ disponible, motivo? }`). */
export function availabilityFromResponse(status: number | null, body: unknown): Availability {
  if (status === 429) return { estado: "error", motivo: "Demasiadas consultas. Esperá unos segundos." };
  if (status !== 200 || typeof body !== "object" || body === null) {
    return { estado: "error", motivo: CHECK_FAILED };
  }
  const { disponible, motivo } = body as { disponible?: unknown; motivo?: unknown };
  if (disponible === true) return { estado: "libre" };
  if (disponible === false) {
    return {
      estado: "tomado",
      motivo: typeof motivo === "string" && motivo ? motivo : "Ese nombre de usuario ya está en uso",
    };
  }
  return { estado: "error", motivo: CHECK_FAILED };
}

/** Registro en una sola página con dos pasos. La contraseña vive solo en este estado del cliente. */
export interface RegistroState {
  paso: 1 | 2;
  email: string;
  username: string;
  password: string;
  codigo: string;
  /** Momento (ms) del último envío del código, para el contador de "Reenviar código". */
  enviadoEn: number | null;
}

export type RegistroEvent =
  | { type: "campo"; campo: "email" | "username" | "password" | "codigo"; valor: string }
  | { type: "enviado"; en: number }
  | { type: "reenviado"; en: number }
  | { type: "volver" };

export const INITIAL_REGISTRO: RegistroState = {
  paso: 1,
  email: "",
  username: "",
  password: "",
  codigo: "",
  enviadoEn: null,
};

export function registroReducer(state: RegistroState, event: RegistroEvent): RegistroState {
  switch (event.type) {
    case "campo":
      return {
        ...state,
        [event.campo]: event.campo === "codigo" ? sanitizeCode(event.valor) : event.valor,
      };
    case "enviado":
      return { ...state, paso: 2, codigo: "", enviadoEn: event.en };
    case "reenviado":
      return { ...state, codigo: "", enviadoEn: event.en };
    case "volver":
      return { ...state, paso: 1, codigo: "" };
  }
}

/** El paso 1 se puede enviar si los datos son válidos y el nombre no se sabe tomado. */
export function canContinue(state: RegistroState, availability: Availability): boolean {
  return (
    looksLikeEmail(state.email) &&
    passwordProblem(state.password) === null &&
    localUsernameProblem(state.username) === null &&
    availability.estado !== "tomado" &&
    availability.estado !== "invalido"
  );
}

/** Páginas de las que no tiene sentido volver después de ingresar. */
const NOT_A_DESTINATION = ["/ingresar", "/registro", "/recuperar"];

/** Destino propio para `?next=`: una ruta del sitio, nunca otro origen. */
export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/")) return null;
  if (value.startsWith("//") || value.startsWith("/\\") || /[\s\\]/.test(value)) return null;
  if (NOT_A_DESTINATION.some((path) => value === path || value.startsWith(`${path}/`) || value.startsWith(`${path}?`))) {
    return null;
  }
  return value;
}

/** Con el borrado programado, /cuenta ofrece cancelarlo (R31); si no, el next propio o el inicio. */
export function postLoginPath({
  next,
  borradoProgramadoPara,
}: {
  next: unknown;
  borradoProgramadoPara: string | null | undefined;
}): string {
  if (borradoProgramadoPara) return "/cuenta";
  return safeNext(next) ?? "/";
}

/** Diferencia de alto a partir de la que se considera abierto el teclado virtual. */
const KEYBOARD_THRESHOLD = 150;

/** Con el teclado abierto la barra de acción deja de ser fija y pasa al final del formulario (L22). */
export function isKeyboardOpen(layoutHeight: number, visualHeight: number): boolean {
  return layoutHeight - visualHeight > KEYBOARD_THRESHOLD;
}

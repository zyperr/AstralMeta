import type { PutBody } from "../interfaces/character-editor.interface";
import type { BuildProblem } from "./build-rules";
import { formatWait, parseRetryAfter, type FailedResponse } from "./game-account.errors";

/** Validación del cuerpo que llega del navegador y mensajes del guardado, en voseo. Solo manda el `codigo`. */

type Rec = Record<string, unknown>;
const isRecord = (value: unknown): value is Rec => typeof value === "object" && value !== null && !Array.isArray(value);

/** Mismos topes que el DTO del backend (guardar-personaje.dto.ts). */
const MAX_INT4 = 2_147_483_647;
const MAX_VALUE = 10_000;
const MAX_TRACES = 100;
const MAX_RELICS = 6;
const MAX_SUBSTATS = 6;
const SLOTS = ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT"];
/** Como el DTO: fecha con hora (el `actualizadoEn` de la API), hasta 40 caracteres. */
const VERSION = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
const MAX_VERSION = 40;

const small = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_VALUE;
const id = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_INT4;

function parseRelic(value: unknown): PutBody["reliquias"][number] | null {
  if (!isRecord(value) || typeof value.ranura !== "string" || !SLOTS.includes(value.ranura)) return null;
  if (!id(value.id) || !small(value.nivel) || !id(value.principal) || !Array.isArray(value.substats) || value.substats.length > MAX_SUBSTATS) return null;
  const substats = [];
  for (const sub of value.substats) {
    if (!isRecord(sub) || !id(sub.afijoId) || !small(sub.cantidad) || !small(sub.mejoras)) return null;
    substats.push({ afijoId: sub.afijoId, cantidad: sub.cantidad, mejoras: sub.mejoras });
  }
  return { ranura: value.ranura, id: value.id, nivel: value.nivel, principal: value.principal, substats };
}

/**
 * Lo que la acción acepta del cliente: la forma y los topes, no las reglas del juego (esas las decide el
 * servidor). Reconstruye el objeto: lo que sobra no se reenvía, porque el servidor rechaza campos de más.
 */
export function parsePutBody(value: unknown): PutBody | null {
  if (!isRecord(value)) return null;
  const { nivel, ascension, eidolon, mejoradoId, varianteId, trazas, conoDeLuz, reliquias, versionEsperada } = value;
  if (!small(nivel) || !small(ascension) || !small(eidolon) || !id(varianteId)) return null;
  if (!(mejoradoId === null || small(mejoradoId))) return null;
  const hasVersion = versionEsperada !== undefined;
  if (hasVersion && versionEsperada !== null && !(typeof versionEsperada === "string" && versionEsperada.length <= MAX_VERSION && VERSION.test(versionEsperada))) {
    return null;
  }
  if (!Array.isArray(trazas) || trazas.length > MAX_TRACES || !Array.isArray(reliquias) || reliquias.length > MAX_RELICS) return null;

  const traces = [];
  for (const trace of trazas) {
    if (!isRecord(trace) || !id(trace.pointId) || !small(trace.nivel)) return null;
    traces.push({ pointId: trace.pointId, nivel: trace.nivel });
  }
  let cone: PutBody["conoDeLuz"] = null;
  if (conoDeLuz !== null) {
    if (!isRecord(conoDeLuz) || !id(conoDeLuz.id) || !small(conoDeLuz.nivel) || !small(conoDeLuz.ascension) || !small(conoDeLuz.superposicion)) return null;
    cone = { id: conoDeLuz.id, nivel: conoDeLuz.nivel, ascension: conoDeLuz.ascension, superposicion: conoDeLuz.superposicion };
  }
  const relics = [];
  for (const relic of reliquias) {
    const parsed = parseRelic(relic);
    if (!parsed) return null;
    relics.push(parsed);
  }
  return {
    nivel,
    ascension,
    eidolon,
    mejoradoId,
    varianteId,
    trazas: traces,
    conoDeLuz: cone,
    reliquias: relics,
    ...(hasVersion && { versionEsperada: versionEsperada as string | null }),
  };
}

const MAX_PROBLEMS = 100;
const MAX_TEXT = 300;

/** Los problemas de un `build_invalida`; null si la lista no se puede leer entera. */
function parseProblems(body: unknown): BuildProblem[] | null {
  const list = isRecord(body) ? body.errores : undefined;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_PROBLEMS) return null;
  const problems: BuildProblem[] = [];
  for (const item of list) {
    if (!isRecord(item) || typeof item.campo !== "string" || typeof item.mensaje !== "string") return null;
    problems.push({ campo: item.campo.slice(0, MAX_TEXT), mensaje: item.mensaje.slice(0, MAX_TEXT) });
  }
  return problems;
}

export interface SaveFailure {
  error: string;
  codigo: string;
  retryAfter?: number;
  errors?: BuildProblem[];
}

const UNAVAILABLE = "No pudimos guardar: el servicio no está disponible. No perdiste nada: probá de nuevo en unos minutos.";

/** Traduce la respuesta fallida del PUT. Nunca descarta el borrador: todos los mensajes dicen que sigue en pantalla. */
export function saveFailure(res: FailedResponse): SaveFailure {
  const { status } = res;
  if (status === null || status >= 500) return { error: UNAVAILABLE, codigo: "no_disponible" };
  const codigo = isRecord(res.body) && typeof res.body.codigo === "string" ? res.body.codigo : null;

  if (status === 401) {
    return { error: "Tu sesión venció. No perdiste nada: iniciá sesión en otra pestaña y volvé a tocar Guardar.", codigo: "sesion_vencida" };
  }
  if (status === 400 && codigo === "build_invalida") {
    const errors = parseProblems(res.body);
    if (errors) {
      return {
        error: `No se guardó nada: hay ${errors.length} ${errors.length === 1 ? "cosa" : "cosas"} por corregir.`,
        codigo: "build_invalida",
        errors,
      };
    }
  }
  if (status === 400) {
    return {
      error: "AstralMeta no aceptó los datos. No perdiste nada: revisá lo que cargaste y probá de nuevo.",
      codigo: "cuerpo_invalido",
    };
  }
  if (status === 404 && codigo === "personaje_desconocido") {
    return {
      error: "AstralMeta todavía no tiene a este personaje en su catálogo, así que no se puede guardar. No perdiste nada de lo que cargaste.",
      codigo: "personaje_desconocido",
    };
  }
  if (status === 409 && codigo === "personaje_cambiado") {
    return { error: "Este personaje cambió en otra pestaña o con una sincronización. Recargá la página para ver la versión nueva; lo que editaste acá no se guardó.", codigo: "personaje_cambiado" };
  }
  if (status === 429) {
    const wait = parseRetryAfter(res.retryAfter);
    return {
      error: `Estás guardando muy seguido. Probá de nuevo ${formatWait(wait)}; no perdiste nada.`,
      codigo: "demasiados_pedidos",
      ...(wait !== null && { retryAfter: wait }),
    };
  }
  return { error: "No pudimos guardar. No perdiste nada: probá de nuevo en unos minutos.", codigo: "error_desconocido" };
}

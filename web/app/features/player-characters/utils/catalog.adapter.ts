import type { CatalogEidolon, CatalogTrace, CharacterCatalog } from "../interfaces/player-character.interface";
import { assetUrl } from "./player-character.adapter";

/**
 * Lo que el detalle usa de GET /characters/:id (nombres, posiciones y requisitos de las trazas, y los
 * textos de los Eidolones). Mantener sincronizado con backend/src/skills/services/skillTrees.service.ts.
 * Es el único lugar de esta feature que conoce ese formato.
 */

type Rec = Record<string, unknown>;
const isRecord = (value: unknown): value is Rec => typeof value === "object" && value !== null && !Array.isArray(value);
const int = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);
const numbers = (value: unknown): number[] =>
  Array.isArray(value) ? value.filter((n): n is number => typeof n === "number" && Number.isFinite(n)) : [];

/** Dígitos finales del id de un nodo del árbol tras el prefijo del personaje. */
const NODE_ID_DIGITS = 3;

export function toTrace(value: unknown): CatalogTrace | null {
  if (!isRecord(value) || !int(value.id) || typeof value.anchor !== "string") return null;
  const match = /^Point(\d+)$/.exec(value.anchor);
  if (!match) {
    console.warn(`Nodo del árbol omitido (${value.id}): anchor desconocido.`);
    return null;
  }
  const first = Array.isArray(value.levels) && isRecord(value.levels[0]) ? value.levels[0] : {};
  const properties = Array.isArray(first.properties)
    ? first.properties.flatMap((p) =>
        isRecord(p) && typeof p.type === "string" && typeof p.value === "number" && Number.isFinite(p.value)
          ? [{ type: p.type, value: p.value }]
          : [],
      )
    : [];
  return {
    id: value.id,
    anchor: Number(match[1]),
    preIds: Array.isArray(value.pre_points) ? value.pre_points.filter(int) : [],
    maxLevel: int(value.max_level) ? value.max_level : 1,
    name: text(value.name),
    desc: text(value.desc),
    params: Array.isArray(value.params) ? numbers(value.params[0]) : [],
    icon: assetUrl(typeof value.icon === "string" ? value.icon : null),
    requiredPromotion: int(first.promotion) ? first.promotion : 0,
    levels: Array.isArray(value.levels)
      ? value.levels.map((l) => ({
          level: isRecord(l) && int(l.level) ? l.level : 0,
          promotion: isRecord(l) && int(l.promotion) ? l.promotion : 0,
        }))
      : [],
    properties,
  };
}

export function toEidolon(value: unknown): CatalogEidolon | null {
  if (!isRecord(value) || !int(value.rank) || value.rank < 1 || value.rank > 6) return null;
  const name = text(value.name);
  const desc = text(value.desc);
  if (!name || !desc) return null;
  return {
    rank: value.rank,
    name,
    desc,
    params: numbers(value.params),
    icon: assetUrl(typeof value.icon === "string" ? value.icon : null),
  };
}

/**
 * `enhancedId` solo dice si el personaje guardado usa la versión mejorada: los nodos de cada versión se
 * reconocen por su prefijo (el id del personaje, o "1" + id si está mejorado).
 */
export function toCharacterCatalog(body: unknown, characterId: number, enhancedId: number | null): CharacterCatalog | null {
  if (!isRecord(body) || !Array.isArray(body.skill_trees)) return null;
  const prefix = enhancedId === null ? String(characterId) : `1${characterId}`;
  const traces = body.skill_trees
    .flatMap((tree) => {
      const trace = toTrace(tree);
      return trace && String(trace.id).slice(0, -NODE_ID_DIGITS) === prefix ? [trace] : [];
    })
    .sort((a, b) => a.anchor - b.anchor);
  const eidolons = Array.isArray(body.ranks)
    ? body.ranks.flatMap((rank) => {
        const eidolon = toEidolon(rank);
        return eidolon ? [eidolon] : [];
      })
    : [];
  return { traces, eidolons: eidolons.sort((a, b) => a.rank - b.rank) };
}

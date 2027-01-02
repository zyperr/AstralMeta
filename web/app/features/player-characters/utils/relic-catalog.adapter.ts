import type { RelicSlot } from "../../../core/utils/game.meta";
import type {
  BuildPriority,
  RecommendedRelics,
  RecommendedSet,
  RelicAffix,
  RelicCatalog,
  RelicPiece,
  RelicSetInfo,
  RelicSubAffix,
} from "../interfaces/character-editor.interface";
import { assetUrl } from "./player-character.adapter";

/**
 * Lo que el editor usa de GET /relics, GET /relics/sets y GET /relics/affixes, y de `builds` en
 * GET /characters/:id. Mantener sincronizado con backend/src/relics/relics.service.ts (`getAffixes`),
 * backend/src/entities/relics.entity.ts y backend/src/builds/utils/build-groups.ts. Se compacta en el
 * servidor: al navegador llega solo lo que el editor usa.
 */

type Rec = Record<string, unknown>;
const isRecord = (value: unknown): value is Rec => typeof value === "object" && value !== null && !Array.isArray(value);
const int = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);
const num = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value.trim() : null);

const SLOTS: readonly RelicSlot[] = ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT"];
const PRIORITIES: readonly BuildPriority[] = ["S", "A", "B"];

function toPiece(value: unknown): RelicPiece | null {
  if (!isRecord(value) || !int(value.id) || value.id < 1 || !int(value.setId) || !int(value.rarity) || !int(value.maxLevel)) return null;
  const slot = SLOTS.find((s) => s === value.type);
  const name = text(value.name);
  if (!slot || !name || value.rarity < 1 || value.rarity > 5 || value.maxLevel < 0) return null;
  return {
    id: value.id,
    setId: value.setId,
    slot,
    rarity: value.rarity,
    maxLevel: value.maxLevel,
    mainGroup: int(value.mainAffixId) ? value.mainAffixId : null,
    subGroup: int(value.subAffixId) ? value.subAffixId : null,
    name,
    icon: assetUrl(typeof value.icon === "string" ? value.icon : null),
  };
}

function toSet(value: unknown): RelicSetInfo | null {
  if (!isRecord(value) || !int(value.id) || typeof value.is_planar !== "boolean") return null;
  const name = text(value.name);
  return name ? { id: value.id, name, icon: assetUrl(typeof value.icon === "string" ? value.icon : null), isPlanar: value.is_planar } : null;
}

function toAffix(value: unknown): RelicAffix | null {
  if (!isRecord(value) || !int(value.grupo) || !int(value.afijo) || typeof value.esPorcentaje !== "boolean" || !num(value.base) || !num(value.paso)) {
    return null;
  }
  const property = text(value.propiedad);
  const name = text(value.nombre);
  if (!property || !name) return null;
  return { group: value.grupo, affixId: value.afijo, property, name, isPercent: value.esPorcentaje, base: value.base, step: value.paso };
}

function toSubAffix(value: unknown): RelicSubAffix | null {
  const affix = toAffix(value);
  if (!affix || !isRecord(value) || !int(value.pasosPorMejora) || value.pasosPorMejora < 0) return null;
  return { ...affix, stepsPerUpgrade: value.pasosPorMejora };
}

function list<T>(items: unknown[], read: (value: unknown) => T | null, what: string): T[] {
  let skipped = 0;
  const out = items.flatMap((item) => {
    const parsed = read(item);
    if (!parsed) skipped += 1;
    return parsed ? [parsed] : [];
  });
  if (skipped > 0) console.warn(`${skipped} ${what} omitidos del catálogo de reliquias: forma desconocida.`);
  return out;
}

/** Las tres respuestas juntas; null si alguna no tiene la forma esperada (el editor no puede armarse sin ellas). */
export function toRelicCatalog(relics: unknown, sets: unknown, affixes: unknown): RelicCatalog | null {
  if (!Array.isArray(relics) || !isRecord(sets) || !Array.isArray(sets.data) || !isRecord(affixes)) return null;
  if (!Array.isArray(affixes.principales) || !Array.isArray(affixes.substats)) return null;
  return {
    pieces: list(relics, toPiece, "piezas"),
    sets: list(sets.data, toSet, "sets"),
    mains: list(affixes.principales, toAffix, "stats principales"),
    subs: list(affixes.substats, toSubAffix, "substats"),
  };
}

interface Ranked {
  priority: BuildPriority;
  position: number;
  set: RecommendedSet;
}

/** El primero por prioridad (S, A, B) y después por posición: el mismo orden que usa la ficha del personaje. */
function topSet(entries: unknown): RecommendedSet | null {
  if (!Array.isArray(entries)) return null;
  const ranked = entries.flatMap((entry): Ranked[] => {
    if (!isRecord(entry) || !isRecord(entry.set) || !int(entry.set.id) || !int(entry.position)) return [];
    const priority = PRIORITIES.find((p) => p === entry.priority);
    const name = text(entry.set.name);
    if (!priority || !name) return [];
    return [{ priority, position: entry.position, set: { setId: entry.set.id, name, priority } }];
  });
  ranked.sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.position - b.position || a.set.setId - b.set.setId);
  return ranked[0]?.set ?? null;
}

/** Sets y stats principales recomendados de `builds`; sin builds, nada (R37: arranca vacío y lo dice). */
export function toRecommendedRelics(builds: unknown): RecommendedRelics {
  if (!isRecord(builds)) return { cavern: null, planar: null, mainStats: {} };
  const mainStats: RecommendedRelics["mainStats"] = {};
  if (Array.isArray(builds.main_stats)) {
    for (const entry of builds.main_stats) {
      if (!isRecord(entry) || !Array.isArray(entry.options)) continue;
      const slot = SLOTS.find((s) => s === entry.slot);
      const types = entry.options.flatMap((o) => (isRecord(o) && text(o.type) ? [text(o.type)!] : []));
      if (slot && types.length > 0) mainStats[slot] = types;
    }
  }
  return { cavern: topSet(builds.relic_sets), planar: topSet(builds.planars), mainStats };
}

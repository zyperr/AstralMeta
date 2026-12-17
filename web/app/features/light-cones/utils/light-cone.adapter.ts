import { ASSET_BASE } from "../../../core/utils/assets";
import {
  PATH_FROM_API,
  PATH_ORDER,
  type PathId,
  type Rarity,
} from "../../../core/utils/game.meta";
import { one, type SearchParams } from "../../../core/utils/search-params";
import type {
  BonusTag,
  LightCone,
  LightConeApi,
  LightConeFilters,
  LightConePassive,
  LightConeSort,
} from "../interfaces/light-cone.interface";
import { BONUS_ORDER } from "./light-cone.utils";

export { ASSET_BASE };

const isRarity = (n: number): n is Rarity => n === 3 || n === 4 || n === 5;

/** Nivel máximo del cono: las estadísticas se calculan a ese nivel. */
const MAX_LEVEL = 80;

function toPassive(api: LightConeApi): LightConePassive {
  const rank = api.superimpositions;
  return {
    name: rank.skill ?? api.skillName ?? "",
    desc: rank.desc ?? api.skillDesc ?? "",
    params: rank.params ?? [],
  };
}

function toStats(api: LightConeApi): LightCone["stats"] {
  const tiers = (api.promotions as { values?: Record<string, { base: number; step: number }>[] })
    .values;
  const top = tiers?.[tiers.length - 1];
  const at80 = (stat?: { base: number; step: number }) =>
    stat ? Math.floor(stat.base + stat.step * (MAX_LEVEL - 1)) : 0;

  return { hp: at80(top?.hp), atk: at80(top?.atk), def: at80(top?.def) };
}

/**
 * Convierte un cono tal como lo devuelve el backend en el modelo de la pantalla.
 * Devuelve null si la vía o la rareza no se reconocen, para no romper la lista.
 * Lo que la API no trae (fuente, portadores, tasa de uso, bonificaciones) queda vacío.
 */
export function toLightCone(api: LightConeApi): LightCone | null {
  const path = PATH_FROM_API[api.path];
  if (!path || !isRarity(api.rarity)) {
    console.warn(`Cono de luz omitido (${api.id}): vía "${api.path}", rareza ${api.rarity}`);
    return null;
  }

  return {
    id: String(api.id),
    name: api.name,
    rarity: api.rarity,
    path,
    image: api.portrait ? `${ASSET_BASE}${api.portrait}` : undefined,
    stats: toStats(api),
    passive: toPassive(api),
    bonuses: [],
    carriers: [],
  };
}

export const DEFAULT_FILTERS: LightConeFilters = {
  query: "",
  path: null,
  rarity: null,
  bonus: null,
  sort: "rarity",
};

const SORT_KEYS: readonly LightConeSort[] = ["rarity", "pick", "name"];

/** Lee los filtros de la URL (?q=&via=&rareza=&bonificacion=&orden=), ignorando valores inválidos. */
export function parseFilters(params: SearchParams): LightConeFilters {
  const path = one(params.via);
  const rarity = Number(one(params.rareza));
  const bonus = one(params.bonificacion);
  const sort = one(params.orden);
  return {
    query: one(params.q) ?? "",
    path: path && PATH_ORDER.includes(path as PathId) ? (path as PathId) : null,
    rarity: isRarity(rarity) ? rarity : null,
    bonus: bonus && BONUS_ORDER.includes(bonus as BonusTag) ? (bonus as BonusTag) : null,
    sort: SORT_KEYS.includes(sort as LightConeSort)
      ? (sort as LightConeSort)
      : DEFAULT_FILTERS.sort,
  };
}

/** Inverso de parseFilters: solo escribe lo que difiere del valor por defecto. */
export function filtersToSearch(filters: LightConeFilters): string {
  const p = new URLSearchParams();
  if (filters.query.trim()) p.set("q", filters.query.trim());
  if (filters.path) p.set("via", filters.path);
  if (filters.rarity) p.set("rareza", String(filters.rarity));
  if (filters.bonus) p.set("bonificacion", filters.bonus);
  if (filters.sort !== DEFAULT_FILTERS.sort) p.set("orden", filters.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

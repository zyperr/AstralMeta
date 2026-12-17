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

/**
 * Las imágenes que guarda el backend son rutas relativas
 * ("image/light_cone_portrait/20000.png"). Se piden al repositorio de recursos
 * de donde salen los datos. Si más adelante las alojan ustedes, cambien solo esto.
 */
export const ASSET_BASE =
  "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/";

const isRarity = (n: number): n is Rarity => n === 3 || n === 4 || n === 5;

/** Nivel máximo del cono: las estadísticas se calculan a ese nivel. */
const MAX_LEVEL = 80;

/**
 * Marcador de la descripción: "#1[i]%", "#2[i]", "#1[f1]%"…
 *  - número: posición del valor dentro de cada arreglo de `params` (empieza en 1)
 *  - formato: "i" = entero, "f1"/"f2" = 1 o 2 decimales
 *  - "%" final: el valor viene como fracción (0.12) y se muestra como 12%
 */
const MARKER = /#(\d+)\[(i|f\d)\](%?)/g;

function formatValue(value: number, spec: string, percent: boolean): string {
  const n = percent ? value * 100 : value;
  const digits = spec === "i" ? 0 : Number(spec.slice(1));
  const text = digits === 0 ? String(Math.round(n)) : n.toFixed(digits);
  return text.replace(".", ",") + (percent ? "%" : "");
}

function toPassive(api: LightConeApi): LightConePassive {
  const rank = api.superimpositions;
  const params = rank.params ?? [];
  const source = rank.desc ?? api.skillDesc ?? "";

  // Un arreglo de valores por marcador (índice 0 = #1), con una entrada por superposición.
  const values: string[][] = [];
  const template = source
    .replace(/<[^>]+>/g, "") // etiquetas de formato del juego, por si vienen
    .replace(MARKER, (_all, position: string, spec: string, pct: string) => {
      const index = Number(position) - 1;
      values[index] ??= params.map((row) =>
        formatValue(row[index] ?? 0, spec, pct === "%"),
      );
      // El "%" ya va dentro del valor formateado, así que se quita del texto.
      return `{${index}}`;
    });

  return {
    name: rank.skill ?? api.skillName ?? "",
    template,
    values,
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

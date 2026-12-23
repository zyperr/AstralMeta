import { displayName } from "../../../core/utils/character-name";
import {
  ELEMENT_FROM_API,
  ELEMENTS,
  PATH_FROM_API,
  PATH_ORDER,
  type ElementId,
  type PathId,
} from "../../../core/utils/game.meta";
import { one, type SearchParams } from "../../../core/utils/search-params";
import type {
  TierCharacter,
  TierEntryApi,
  TierListFilters,
  TierMode,
  TierModeId,
  TierModeListApi,
  TierRank,
  TierRow,
} from "../interfaces/tier-list.interface";
import { MODE_FROM_API, MODE_ORDER, TIER_RANKS } from "./tier-list.utils";

const DATE_FORMAT = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Fecha legible ("22 de diciembre de 2026") o null si falta o no es válida. */
function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : DATE_FORMAT.format(date);
}

/** Convierte una entrada de la API; devuelve null (con aviso) si algún dato no se reconoce. */
function toTierCharacter(entry: TierEntryApi): { tier: TierRank; character: TierCharacter } | null {
  const { character } = entry;
  const tier = TIER_RANKS.find((rank) => rank === entry.tier);
  const element = ELEMENT_FROM_API[character.element];
  const path = PATH_FROM_API[character.path];
  if (!tier || !element || !path || (character.rarity !== 4 && character.rarity !== 5)) {
    console.warn(
      `Entrada de tier list omitida (${character.id}): tier "${entry.tier}", elemento "${character.element}", vía "${character.path}", rareza ${character.rarity}`,
    );
    return null;
  }
  return {
    tier,
    character: {
      id: character.id,
      name: displayName(character.name),
      rarity: character.rarity,
      element,
      path,
      icon: character.icon,
    },
  };
}

function toTierMode(id: TierModeId, api: TierModeListApi | undefined): TierMode {
  const byTier = new Map<TierRank, TierCharacter[]>(TIER_RANKS.map((rank) => [rank, []]));
  for (const entry of api?.entries ?? []) {
    const converted = toTierCharacter(entry);
    if (converted) byTier.get(converted.tier)?.push(converted.character);
  }
  const rows: TierRow[] = TIER_RANKS.map((tier) => ({ tier, characters: byTier.get(tier) ?? [] }));
  const updatedAt = api?.updatedAt ?? null;
  return {
    id,
    patch: api?.patch ?? null,
    updatedAt,
    updatedLabel: formatDate(updatedAt),
    rows,
  };
}

/**
 * Convierte GET /tiers en el modelo de la pantalla. Siempre devuelve los tres modos en orden,
 * aunque la API omita alguno, y las cinco filas de cada uno. Respeta el orden recibido dentro de cada tier.
 */
export function toTierModes(api: TierModeListApi[]): TierMode[] {
  const byId = new Map<TierModeId, TierModeListApi>();
  for (const list of api) {
    const id = MODE_FROM_API[list.mode];
    if (!id) {
      console.warn(`Modo de tier list omitido: "${list.mode}"`);
      continue;
    }
    if (!byId.has(id)) byId.set(id, list);
  }
  return MODE_ORDER.map((id) => toTierMode(id, byId.get(id)));
}

export const DEFAULT_FILTERS: TierListFilters = {
  mode: "moc",
  element: null,
  path: null,
};

/** Lee los filtros de la URL (?modo=&elemento=&via=), ignorando valores inválidos. */
export function parseFilters(params: SearchParams): TierListFilters {
  const mode = one(params.modo);
  const element = one(params.elemento);
  const path = one(params.via);
  return {
    mode: MODE_ORDER.find((id) => id === mode) ?? DEFAULT_FILTERS.mode,
    element: element && element in ELEMENTS ? (element as ElementId) : null,
    path: path && PATH_ORDER.includes(path as PathId) ? (path as PathId) : null,
  };
}

/** Inverso de parseFilters: solo escribe lo que difiere del valor por defecto. */
export function filtersToSearch(filters: TierListFilters): string {
  const p = new URLSearchParams();
  if (filters.mode !== DEFAULT_FILTERS.mode) p.set("modo", filters.mode);
  if (filters.element) p.set("elemento", filters.element);
  if (filters.path) p.set("via", filters.path);
  const s = p.toString();
  return s ? `?${s}` : "";
}

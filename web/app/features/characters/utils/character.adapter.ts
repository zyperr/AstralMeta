import {
  ELEMENT_FROM_API,
  ELEMENTS,
  PATH_FROM_API,
  PATH_ORDER,
  type ElementId,
  type PathId,
} from "../../../core/utils/game.meta";
import { displayName } from "../../../core/utils/character-name";
import type { Gender } from "../../../core/utils/game-text";
import { one, type SearchParams } from "../../../core/utils/search-params";
import type {
  CharacterAltImages,
  CharacterBasic,
  CharacterListItemApi,
  CharacterCardData,
  CharacterDetail,
  CharacterDetailApi,
  CharacterEidolon,
  CharacterFilters,
  PromotionStats,
} from "../interfaces/character.interface";
import type { CharacterRarity } from "./character.meta";
import { toCharacterBuilds } from "./character.builds.adapter";
import { toMaterialCosts } from "./character.materials.adapter";
import { splitSkillSets } from "./character.skills";
import { toCharacterSummary } from "./character.summary";
import { toCharacterTraces } from "./character.traces";

export { displayName } from "../../../core/utils/character-name";

/**
 * Arte de la versión femenina del Trazacaminos. Devuelve null si no hay `alt_preview`.
 * Si faltan `alt_icon` o `alt_portrait`, se usa `alt_preview` como respaldo para esos dos.
 */
function toAltImages(api: CharacterBasic): CharacterAltImages | null {
  const valid = (value: string | null | undefined): value is string =>
    typeof value === "string" && value.trim() !== "";
  if (!valid(api.alt_preview)) return null;
  return {
    icon: valid(api.alt_icon) ? api.alt_icon : api.alt_preview,
    image: api.alt_preview,
    portrait: valid(api.alt_portrait) ? api.alt_portrait : api.alt_preview,
  };
}

/**
 * Convierte un personaje del backend en el modelo de la galería.
 * Devuelve null si el elemento, la vía o la rareza no se reconocen, para no romper la lista.
 */
export function toCharacterCard(api: CharacterListItemApi): CharacterCardData | null {
  const element = ELEMENT_FROM_API[api.element];
  const path = PATH_FROM_API[api.path];
  if (!element || !path || (api.rarity !== 4 && api.rarity !== 5)) {
    console.warn(
      `Personaje omitido (${api.id}): elemento "${api.element}", vía "${api.path}", rareza ${api.rarity}`,
    );
    return null;
  }

  return {
    id: api.id,
    name: displayName(api.name),
    rarity: api.rarity,
    element,
    path,
    energy: api.max_sp,
    usesEnergy: api.uses_energy ?? true,
    image: api.preview,
    altImages: toAltImages(api),
  };
}

/**
 * Convierte la respuesta de GET /characters/:id en el modelo de la pantalla de detalle.
 * Devuelve null si el elemento, la vía o la rareza no se reconocen.
 */
export function toCharacterDetail(api: CharacterDetailApi): CharacterDetail | null {
  const element = ELEMENT_FROM_API[api.element];
  const path = PATH_FROM_API[api.path];
  if (!element || !path || (api.rarity !== 4 && api.rarity !== 5)) {
    console.warn(
      `Personaje omitido (${api.id}): elemento "${api.element}", vía "${api.path}", rareza ${api.rarity}`,
    );
    return null;
  }

  const promotions: PromotionStats[] = (api.promotions ?? [])
    .map((p) => ({
      ascension: p.ascension_level,
      hp: { base: p.hp_base, step: p.hp_step },
      atk: { base: p.atk_base, step: p.atk_step },
      def: { base: p.def_base, step: p.def_step },
      spd: { base: p.spd_base, step: p.spd_step },
    }))
    .sort((a, b) => a.ascension - b.ascension);

  const { normal, enhanced } = splitSkillSets(api.id, api.skills ?? []);

  const traces = toCharacterTraces(api.id, api.skill_trees ?? []);

  const eidolons: CharacterEidolon[] = (api.ranks ?? [])
    .filter((r) => Number.isInteger(r.rank) && r.rank >= 1 && r.rank <= 6 && r.desc?.trim())
    .map((r) => ({
      id: r.id,
      rank: r.rank,
      name: r.name ?? "",
      desc: r.desc,
      params: (r.params ?? []).filter((p) => typeof p === "number" && Number.isFinite(p)),
      icon: r.icon,
    }))
    .sort((a, b) => a.rank - b.rank);

  return {
    id: api.id,
    name: displayName(api.name),
    rarity: api.rarity,
    element,
    path,
    energy: api.max_sp,
    image: api.preview,
    icon: api.icon,
    altImages: toAltImages(api),
    intro: api.intro?.trim() ? api.intro : null,
    promotions,
    skills: normal,
    enhancedSkills: enhanced,
    traces: traces.normal,
    enhancedTraces: traces.enhanced,
    eidolons,
    materialCosts: toMaterialCosts(api),
    builds: toCharacterBuilds(api.builds),
    summary: toCharacterSummary(api.summary),
  };
}

export const DEFAULT_FILTERS: CharacterFilters = {
  query: "",
  element: null,
  path: null,
  rarity: null,
  sort: "rarity",
};

/** Lee los filtros de la URL (?q=&elemento=&via=&rareza=&orden=), ignorando valores inválidos. */
export function parseFilters(params: SearchParams): CharacterFilters {
  const element = one(params.elemento);
  const path = one(params.via);
  const rarity = Number(one(params.rareza));
  return {
    query: one(params.q) ?? "",
    element: element && element in ELEMENTS ? (element as ElementId) : null,
    path: path && PATH_ORDER.includes(path as PathId) ? (path as PathId) : null,
    rarity: rarity === 4 || rarity === 5 ? (rarity as CharacterRarity) : null,
    sort: one(params.orden) === "name" ? "name" : "rarity",
  };
}

/** Inverso de parseFilters: solo escribe lo que difiere del valor por defecto. */
export function filtersToSearch(filters: CharacterFilters): string {
  const p = new URLSearchParams();
  if (filters.query.trim()) p.set("q", filters.query.trim());
  if (filters.element) p.set("elemento", filters.element);
  if (filters.path) p.set("via", filters.path);
  if (filters.rarity) p.set("rareza", String(filters.rarity));
  if (filters.sort !== "rarity") p.set("orden", filters.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Nombre del parámetro de la URL con el género del Trazacaminos (?genero=femenino). */
export const GENDER_PARAM = "genero";

/** Lee el género de la URL: solo "femenino" (exacto) da "female"; cualquier otro valor da "male". */
export function parseGender(params: SearchParams): Gender {
  return one(params[GENDER_PARAM]) === "femenino" ? "female" : "male";
}

/** Inverso de parseGender: la URL por defecto (masculino) queda limpia. */
export function genderToSearch(gender: Gender): string {
  return gender === "female" ? `?${GENDER_PARAM}=femenino` : "";
}

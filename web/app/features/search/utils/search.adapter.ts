import { ASSET_BASE } from "../../../core/utils/assets";
import { normalize } from "../../../core/utils/facets";
import {
  ELEMENTS,
  ELEMENT_FROM_API,
  PATHS,
  PATH_FROM_API,
  type Rarity,
} from "../../../core/utils/game.meta";
import {
  MATERIAL_GROUPS,
  MATERIAL_GROUP_LABEL,
  type MaterialGroup,
  type MaterialRarity,
} from "../../../core/utils/material.meta";
import { ROUTES } from "../../../core/utils/routes";
import type {
  SearchEntry,
  SearchIndexApi,
  SearchIndexItemApi,
} from "../interfaces/search.interface";

/** El Trazacaminos viene con el marcador del juego en lugar de nombre. */
const PLAYER_NAME = "{NICKNAME}";

function displayName(name: string): string {
  return name.includes(PLAYER_NAME) ? "Trazacaminos" : name;
}

/** La API puede traer el ícono como URL absoluta o como ruta relativa a StarRailRes. */
function iconUrl(icon: string): string {
  if (!icon) return "";
  return /^https?:\/\//.test(icon) ? icon : `${ASSET_BASE}${icon}`;
}

const isRarity = (n: number): n is Rarity => n === 3 || n === 4 || n === 5;

const isMaterialRarity = (n: number): n is MaterialRarity =>
  Number.isInteger(n) && n >= 1 && n <= 5;

const isMaterialGroup = (s: string | null | undefined): s is MaterialGroup =>
  !!s && (MATERIAL_GROUPS as readonly string[]).includes(s);

/** Material de progresión: el subtipo debe ser uno de los grupos del catálogo y la rareza de 1 a 5. */
function toMaterialEntry(api: SearchIndexItemApi): SearchEntry | null {
  if (!isMaterialGroup(api.subType) || !isMaterialRarity(api.rarity)) {
    console.warn(
      `Resultado de búsqueda omitido (material ${api.id}): subtipo "${api.subType}", rareza ${api.rarity}`,
    );
    return null;
  }
  return {
    kind: "material",
    id: api.id,
    name: api.name,
    rarity: api.rarity,
    group: api.subType,
    icon: iconUrl(api.icon),
    href: ROUTES.material(api.id),
    normalized: normalize(api.name),
    keywords: normalize(MATERIAL_GROUP_LABEL[api.subType]),
  };
}

/**
 * Convierte una entrada del índice del backend en el modelo del buscador.
 * Devuelve null si el tipo, la vía, el elemento, el subtipo o la rareza no se reconocen.
 */
export function toSearchEntry(api: SearchIndexItemApi): SearchEntry | null {
  if (api.type === "material") return toMaterialEntry(api);

  const path = api.path ? PATH_FROM_API[api.path] : undefined;
  const element = api.element ? ELEMENT_FROM_API[api.element] : undefined;

  if (api.type === "character") {
    if (!path || !element || (api.rarity !== 4 && api.rarity !== 5)) return warnInvalid(api);
    const name = displayName(api.name);
    return {
      kind: "character",
      id: api.id,
      name,
      rarity: api.rarity,
      path,
      element,
      icon: iconUrl(api.icon),
      href: ROUTES.character(api.id),
      normalized: normalize(name),
      keywords: normalize([ELEMENTS[element].label, PATHS[path].label].join(" ")),
    };
  }

  if (api.type === "lightCone") {
    if (!path || !isRarity(api.rarity)) return warnInvalid(api);
    const name = displayName(api.name);
    return {
      kind: "lightCone",
      id: api.id,
      name,
      rarity: api.rarity,
      path,
      icon: iconUrl(api.icon),
      href: ROUTES.lightCone(api.id, name),
      normalized: normalize(name),
      keywords: normalize(PATHS[path].label),
    };
  }

  return warnInvalid(api);
}

function warnInvalid(api: SearchIndexItemApi): null {
  console.warn(
    `Resultado de búsqueda omitido (${api.type} ${api.id}): vía "${api.path}", elemento "${api.element}", rareza ${api.rarity}`,
  );
  return null;
}

/**
 * Adapta todo el índice, descartando las entradas que no se reconocen y conservando el orden.
 * El backend ya entrega una sola versión de cada Trazacaminos por vía y elemento.
 */
export function toSearchIndex(api: SearchIndexApi): SearchEntry[] {
  return api.items.flatMap((item) => {
    const entry = toSearchEntry(item);
    return entry ? [entry] : [];
  });
}

import { ASSET_BASE } from "../../../core/utils/assets";
import { normalize } from "../../../core/utils/facets";
import {
  ELEMENTS,
  ELEMENT_FROM_API,
  PATHS,
  PATH_FROM_API,
  type Rarity,
} from "../../../core/utils/game.meta";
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

const isRarity =(n: number): n is Rarity => n === 3 || n === 4 || n === 5;

/**
 * Convierte una entrada del índice del backend en el modelo del buscador.
 * Devuelve null si el tipo, la vía, el elemento o la rareza no se reconocen.
 */
export function toSearchEntry(api: SearchIndexItemApi): SearchEntry | null {
  const path = PATH_FROM_API[api.path];
  const isCharacter = api.type === "character";
  const element = api.element ? ELEMENT_FROM_API[api.element] : undefined;
  const validRarity = isCharacter
    ? api.rarity === 4 || api.rarity === 5
    : isRarity(api.rarity);

  if (
    (api.type !== "character" && api.type !== "lightCone") ||
    !path ||
    !validRarity ||
    (isCharacter && !element)
  ) {
    console.warn(
      `Resultado de búsqueda omitido (${api.type} ${api.id}): vía "${api.path}", elemento "${api.element}", rareza ${api.rarity}`,
    );
    return null;
  }

  const name = displayName(api.name);
  const href = isCharacter
    ? `/characters/${api.id}`
    : `/light-cones?${new URLSearchParams({ q: name, cono: String(api.id) })}`;

  return {
    kind: api.type,
    id: api.id,
    name,
    rarity: api.rarity as Rarity,
    path,
    ...(isCharacter ? { element } : {}),
    icon: iconUrl(api.icon),
    href,
    normalized: normalize(name),
    keywords: normalize(
      [isCharacter && element ? ELEMENTS[element].label : "", PATHS[path].label]
        .filter(Boolean)
        .join(" "),
    ),
  };
}

/**
 * Adapta todo el índice, descartando las entradas que no se reconocen.
 * Además, los personajes que repiten (nombre, vía, elemento) de otro ya visto se descartan,
 * conservando el primero (el de id más bajo si el índice viene ordenado por id): son las variantes
 * masculina y femenina del Trazacaminos, que se ven idénticas. Ambas páginas existen; se deja una
 * sola para no mostrar filas duplicadas. Los conos no se deduplican.
 */
export function toSearchIndex(api: SearchIndexApi): SearchEntry[] {
  const seen = new Set<string>();
  return api.items.flatMap((item) => {
    const entry = toSearchEntry(item);
    if (!entry) return [];
    if (entry.kind === "character") {
      const key = `${entry.kind}|${entry.name}|${entry.path}|${entry.element}`;
      if (seen.has(key)) return [];
      seen.add(key);
    }
    return [entry];
  });
}

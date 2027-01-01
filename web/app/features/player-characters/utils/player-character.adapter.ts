import { ASSET_BASE } from "../../../core/utils/assets";
import { displayName } from "../../../core/utils/character-name";
import {
  ELEMENT_FROM_API,
  PATH_FROM_API,
  PATHS,
  type ElementId,
  type PathId,
  type RelicSlot,
} from "../../../core/utils/game.meta";
import type {
  DataSource,
  PlayerCharacter,
  PlayerLightCone,
  PlayerRelic,
  PlayerStat,
  PlayerSubStat,
} from "../interfaces/player-character.interface";

/** Único lugar que conoce el formato de GET /player-characters. */

const SLOTS: readonly RelicSlot[] = ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT"];
const SAFE_PATH = /^[A-Za-z0-9_\-]+(?:\/[A-Za-z0-9_\-.]+)*$/;

/**
 * URL de una imagen del repositorio de recursos. La API guarda rutas relativas; `next/image` solo
 * acepta ese host, así que cualquier otra cosa se descarta en vez de romper la página.
 */
export function assetUrl(path: string | null | undefined): string | null {
  if (typeof path !== "string") return null;
  const text = path.trim();
  if (text === "") return null;
  if (text.startsWith(ASSET_BASE)) return assetUrl(text.slice(ASSET_BASE.length)) === null ? null : text;
  if (!SAFE_PATH.test(text) || text.split("/").includes("..") || text.includes("..")) return null;
  return `${ASSET_BASE}${text}`;
}

type Rec = Record<string, unknown>;
const isRecord = (value: unknown): value is Rec => typeof value === "object" && value !== null && !Array.isArray(value);
const intIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const textOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isIsoOrNull = (value: unknown): value is string | null =>
  value === null || (typeof value === "string" && !Number.isNaN(Date.parse(value)));
const rarityOrNull = (value: unknown): value is number | null => value === null || intIn(value, 1, 5);

function toStat(value: unknown): PlayerStat | null {
  if (!isRecord(value)) return null;
  const { afijoId, sinDatos, propiedad, nombre, valor, esPorcentaje } = value;
  if (
    !intIn(afijoId, 0, Number.MAX_SAFE_INTEGER) ||
    typeof sinDatos !== "boolean" ||
    !textOrNull(propiedad) ||
    !textOrNull(nombre) ||
    !(valor === null || (typeof valor === "number" && Number.isFinite(valor))) ||
    !(esPorcentaje === null || typeof esPorcentaje === "boolean")
  ) {
    return null;
  }
  return { affixId: afijoId, noData: sinDatos, property: propiedad, name: nombre, value: valor, isPercent: esPorcentaje };
}

function toSubStat(value: unknown): PlayerSubStat | null {
  const stat = toStat(value);
  if (!stat || !isRecord(value)) return null;
  const { cantidad, mejoras } = value;
  if (!intIn(cantidad, 0, 100) || !intIn(mejoras, 0, 100)) return null;
  return { ...stat, count: cantidad, upgrades: mejoras };
}

function toRelic(value: unknown): PlayerRelic | null {
  if (!isRecord(value)) return null;
  const { ranura, id, sinDatos, nombre, rareza, icono, nivel, set, principal, substats } = value;
  const main = toStat(principal);
  if (
    typeof ranura !== "string" ||
    !SLOTS.includes(ranura as RelicSlot) ||
    !intIn(id, 0, Number.MAX_SAFE_INTEGER) ||
    typeof sinDatos !== "boolean" ||
    !textOrNull(nombre) ||
    !rarityOrNull(rareza) ||
    !textOrNull(icono) ||
    !intIn(nivel, 0, 15) ||
    !main ||
    !Array.isArray(substats) ||
    substats.length > 4
  ) {
    return null;
  }
  const subs = substats.map(toSubStat);
  if (subs.some((s) => s === null)) return null;

  let setModel: PlayerRelic["set"] = null;
  if (set !== null) {
    if (!isRecord(set) || !intIn(set.id, 0, Number.MAX_SAFE_INTEGER) || typeof set.nombre !== "string" || typeof set.esPlanar !== "boolean") {
      return null;
    }
    setModel = {
      id: set.id,
      name: set.nombre,
      icon: assetUrl(typeof set.icono === "string" ? set.icono : null),
      isPlanar: set.esPlanar,
    };
  }

  return {
    slot: ranura as RelicSlot,
    id,
    noData: sinDatos,
    name: nombre,
    rarity: rareza,
    icon: assetUrl(icono),
    level: nivel,
    set: setModel,
    main,
    subs: subs as PlayerSubStat[],
  };
}

function iconOf(value: unknown): string | null {
  return isRecord(value) && typeof value.icono === "string" ? assetUrl(value.icono) : null;
}

function toLightCone(value: unknown): PlayerLightCone | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)) return undefined;
  const { id, sinDatos, nombre, rareza, imagen, nivel, ascension, superposicion } = value;
  if (
    !intIn(id, 0, Number.MAX_SAFE_INTEGER) ||
    typeof sinDatos !== "boolean" ||
    !textOrNull(nombre) ||
    !rarityOrNull(rareza) ||
    !(imagen === null || isRecord(imagen)) ||
    !intIn(nivel, 1, 80) ||
    !intIn(ascension, 0, 6) ||
    !intIn(superposicion, 1, 5)
  ) {
    return undefined;
  }
  return { id, noData: sinDatos, name: nombre, rarity: rareza, icon: iconOf(imagen), level: nivel, promotion: ascension, superimposition: superposicion };
}

/** Una vía o elemento desconocido no descarta al personaje: queda sin su insignia. */
/** El Trazacaminos llega con el marcador `{NICKNAME}`: se nombra con su vía, porque hay uno por vía. */
export function characterName(name: string | null, path: PathId | null): string | null {
  if (name === null) return null;
  const shown = displayName(name);
  return shown !== name && path ? `${shown} (${PATHS[path].label})` : shown;
}

export function lookup<T extends string>(table: Record<string, T>, value: string | null, what: string): T | null {
  if (value === null) return null;
  const found = Object.hasOwn(table, value) ? table[value] : undefined;
  if (!found) console.warn(`${what} desconocido en /player-characters: ${value}`);
  return found ?? null;
}

/** Un personaje de la API; null si no tiene la forma esperada. */
export function toPlayerCharacter(value: unknown): PlayerCharacter | null {
  if (!isRecord(value)) return null;
  const v = value;
  const lightCone = toLightCone(v.conoDeLuz);
  if (
    !intIn(v.characterId, 1, Number.MAX_SAFE_INTEGER) ||
    !intIn(v.varianteId, 1, Number.MAX_SAFE_INTEGER) ||
    (v.origen !== "enka" && v.origen !== "manual") ||
    !isIsoOrNull(v.creadoEn) ||
    !isIsoOrNull(v.actualizadoEn) ||
    typeof v.sinDatos !== "boolean" ||
    !textOrNull(v.nombre) ||
    !rarityOrNull(v.rareza) ||
    !textOrNull(v.via) ||
    !textOrNull(v.elemento) ||
    !(v.imagen === null || isRecord(v.imagen)) ||
    !intIn(v.nivel, 1, 80) ||
    !intIn(v.ascension, 0, 6) ||
    !intIn(v.eidolon, 0, 6) ||
    !(v.mejoradoId === null || intIn(v.mejoradoId, 1, Number.MAX_SAFE_INTEGER)) ||
    !Array.isArray(v.trazas) ||
    !Array.isArray(v.reliquias) ||
    lightCone === undefined
  ) {
    return null;
  }

  const traces: PlayerCharacter["traces"] = [];
  for (const trace of v.trazas) {
    if (!isRecord(trace) || !intIn(trace.pointId, 1, Number.MAX_SAFE_INTEGER) || !intIn(trace.nivel, 0, 100)) return null;
    traces.push({ pointId: trace.pointId, level: trace.nivel });
  }
  const relics = v.reliquias.map(toRelic);
  if (relics.some((r) => r === null)) return null;

  const path = lookup<PathId>(PATH_FROM_API, v.via, "Vía");
  const imagen = isRecord(v.imagen) ? v.imagen : null;
  return {
    id: v.characterId,
    variantId: v.varianteId,
    gender: v.varianteId % 2 === 0 ? "female" : "male",
    source: v.origen as DataSource,
    createdAt: v.creadoEn,
    updatedAt: v.actualizadoEn,
    noData: v.sinDatos,
    name: characterName(v.nombre, path),
    rarity: v.rareza,
    path,
    element: lookup<ElementId>(ELEMENT_FROM_API, v.elemento, "Elemento"),
    icon: imagen && typeof imagen.icono === "string" ? assetUrl(imagen.icono) : null,
    // `vista` es el retrato de medio cuerpo; `retrato` es la ilustración completa, ilegible en este tamaño.
    portrait: imagen && typeof imagen.vista === "string" ? assetUrl(imagen.vista) : null,
    level: v.nivel,
    promotion: v.ascension,
    eidolon: v.eidolon,
    enhancedId: v.mejoradoId,
    traces,
    lightCone,
    relics: relics as PlayerRelic[],
  };
}

/**
 * ¿Está guardado pero no se puede leer? El editor lo abriría como nuevo y, como guardar reemplaza todo, perdería
 * sus reliquias. Uno sin id legible podría ser cualquiera, así que también cuenta.
 */
export function hasUnreadableCharacter(body: unknown, characterId: number): boolean {
  if (!isRecord(body) || !Array.isArray(body.personajes)) return false;
  return body.personajes.some((item) => {
    if (toPlayerCharacter(item)) return false;
    const id = isRecord(item) ? item.characterId : undefined;
    return !intIn(id, 1, Number.MAX_SAFE_INTEGER) || id === characterId;
  });
}

/** GET /player-characters → `{ personajes }`. Los malformados se omiten; un cuerpo desconocido da null. */
export function toPlayerCharacters(body: unknown): PlayerCharacter[] | null {
  if (!isRecord(body) || !Array.isArray(body.personajes)) return null;
  return body.personajes.flatMap((item) => {
    const character = toPlayerCharacter(item);
    if (!character) console.warn("Personaje omitido de /player-characters: forma desconocida.");
    return character ? [character] : [];
  });
}

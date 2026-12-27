import { one, type SearchParams } from "../../../core/utils/search-params";

export type CharacterSection = "build" | "resumen";

const MAX_INT4 = 2147483647;

/** Id de la ruta, o null si no puede ser el de un personaje. */
export function parseCharacterId(id: string): number | null {
  if (!/^[1-9]\d*$/.test(id)) return null;
  const value = Number(id);
  return value <= MAX_INT4 ? value : null;
}

export function parseSection(params: SearchParams): CharacterSection {
  return one(params.seccion) === "resumen" ? "resumen" : "build";
}

/** El siguiente sin ese contenido, en el orden de la lista y dando la vuelta; nunca el actual. */
export function nextPending<T extends { id: number; hasBuild: boolean; hasSummary: boolean }>(
  characters: readonly T[],
  currentId: number,
  section: CharacterSection,
): T | null {
  const index = characters.findIndex((character) => character.id === currentId);
  const rest = [...characters.slice(index + 1), ...characters.slice(0, index + 1)];
  const done = section === "build" ? "hasBuild" : "hasSummary";
  return rest.find((character) => character.id !== currentId && !character[done]) ?? null;
}

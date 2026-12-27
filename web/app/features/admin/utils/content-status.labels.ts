import type { PanelCharacter } from "../interfaces/content-status.interface";

/** Hay personajes con el mismo nombre: elemento y vía los distinguen. */
export function characterDetail({ name, elementLabel, pathLabel }: PanelCharacter): string {
  return `${name}, ${elementLabel}, ${pathLabel}`;
}

export function characterAccessibleName(character: PanelCharacter): string {
  const build = character.hasBuild ? "Con build" : "Sin build";
  const summary = character.hasSummary ? "con resumen" : "sin resumen";
  return `${characterDetail(character)}. ${build}, ${summary}`;
}

export function countCharacters(count: number): string {
  return `${count} ${count === 1 ? "personaje" : "personajes"}`;
}

/** `total` son los personajes de la base, antes de filtrar. */
export function emptyMessage(total: number, query: string): string {
  if (total === 0) return "Todavía no hay personajes. Sincroniza los datos del juego para empezar.";
  return query.trim()
    ? `Ningún personaje coincide con “${query}”. Prueba con otro nombre o quita el filtro.`
    : "No queda ninguno pendiente en este filtro.";
}

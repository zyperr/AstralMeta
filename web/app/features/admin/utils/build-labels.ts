import type { SectionNouns } from "../interfaces/build-draft.interface";
import type { BuildPriority } from "../interfaces/publish.interface";
import { MAX_BUILD_ITEMS } from "./build-draft";

/** Descripciones cortas de cada cambio para el botón Deshacer: dicen qué se va a deshacer. */

export function addLabel(count: number, nouns: SectionNouns): string {
  return `agregar ${count} ${count === 1 ? nouns.singular : nouns.plural}`;
}

export function removeLabel(items: readonly { name: string }[], nouns: SectionNouns): string {
  return items.length === 1 ? `quitar ${items[0].name}` : `quitar ${items.length} ${nouns.plural}`;
}

export function priorityLabel(items: readonly { name: string }[], priority: BuildPriority): string {
  return items.length === 1 ? `pasar ${items[0].name} a ${priority}` : `pasar ${items.length} a ${priority}`;
}

export function moveLabel(name: string): string {
  return `mover ${name}`;
}

export function noteLabel(name: string): string {
  return `nota de ${name}`;
}

export function statLabel(name: string, added: boolean): string {
  return `${added ? "agregar" : "quitar"} estadística ${name}`;
}

export function undoDoneText(label: string): string {
  return `Deshiciste: ${label}.`;
}

export function redoDoneText(label: string): string {
  return `Rehiciste: ${label}.`;
}

/** Deshacer un "quitar" puede dejar la build y lo marcado por encima del tope. */
export function undoOverflowText(excess: number): string {
  return `Con lo que tenés marcado te pasás por ${excess} del tope de ${MAX_BUILD_ITEMS}. Desmarcá ${excess} o quitá recomendaciones antes de agregar.`;
}

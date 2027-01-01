import {
  ELEMENT_FROM_API,
  PATH_FROM_API,
  type ElementId,
  type PathId,
} from "../../../core/utils/game.meta";
import type { BuildPriority, EditorCatalog, EditorCharacter, EditorCone, EditorTrace, PickerCharacter, RecommendedCone } from "../interfaces/character-editor.interface";
import { toEidolon, toTrace } from "./catalog.adapter";
import { assetUrl, characterName, lookup } from "./player-character.adapter";
import { toRecommendedRelics } from "./relic-catalog.adapter";

/**
 * Lo que el editor y el selector leen del catálogo público: GET /characters/:id (árbol con requisitos por
 * nivel, Eidolones y builds), GET /light-cones?path= y GET /characters. Único lugar que conoce esos formatos.
 * Se compacta en el servidor: al navegador solo llega lo que la pantalla usa (punto 8).
 */

type Rec = Record<string, unknown>;
const isRecord = (value: unknown): value is Rec => typeof value === "object" && value !== null && !Array.isArray(value);
const int = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() !== "" ? value : null);
const imageOf = (value: unknown): string | null => assetUrl(typeof value === "string" ? value : null);
const byRarityThenName = (a: { rarity: number; name: string }, b: { rarity: number; name: string }) =>
  b.rarity - a.rarity || a.name.localeCompare(b.name, "es");

const TRAILBLAZER_MARKER = "{NICKNAME}";
/** Dígitos finales del id de un nodo tras el prefijo del personaje. */
const NODE_ID_DIGITS = 3;

const PRIORITIES: readonly BuildPriority[] = ["S", "A", "B"];

/** Todos los conos de las builds recomendadas, de mejor a peor: S, A y B, por posición y después por id. */
function recommendedCones(builds: unknown): RecommendedCone[] {
  if (!isRecord(builds) || !Array.isArray(builds.light_cones)) return [];
  const found = builds.light_cones.flatMap((entry): RecommendedCone[] => {
    if (!isRecord(entry) || !int(entry.position) || !isRecord(entry.light_cone)) return [];
    const priority = PRIORITIES.find((p) => p === entry.priority);
    const id = entry.light_cone.id;
    return priority && int(id) && id > 0 ? [{ id, priority, position: entry.position }] : [];
  });
  return found.sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.position - b.position || a.id - b.id);
}

export function toEditorCatalog(body: unknown, characterId: number): EditorCatalog | null {
  if (!isRecord(body) || body.id !== characterId || !Array.isArray(body.skill_trees)) return null;
  const rawName = text(body.name);
  const path = lookup<PathId>(PATH_FROM_API, text(body.path), "Vía");
  const element = lookup<ElementId>(ELEMENT_FROM_API, text(body.element), "Elemento");
  if (!rawName || !path || !element || !int(body.rarity)) return null;

  const altIcon = imageOf(body.alt_icon);
  const character: EditorCharacter = {
    id: characterId,
    name: characterName(rawName, path) ?? rawName,
    path,
    apiPath: body.path as string,
    element,
    rarity: body.rarity,
    icon: imageOf(body.icon),
    portrait: imageOf(body.preview),
    altIcon,
    altPortrait: imageOf(body.alt_preview),
    isTrailblazer: altIcon !== null || rawName.includes(TRAILBLAZER_MARKER),
  };

  const prefixes = new Set([String(characterId), `1${characterId}`]);
  const traces = body.skill_trees
    .flatMap((tree): EditorTrace[] => {
      const trace = toTrace(tree);
      if (!trace || !prefixes.has(String(trace.id).slice(0, -NODE_ID_DIGITS))) return [];
      return [{ ...trace, levels: trace.levels ?? [] }];
    })
    .sort((a, b) => a.id - b.id);
  const eidolons = Array.isArray(body.ranks)
    ? body.ranks.flatMap((rank) => {
        const eidolon = toEidolon(rank);
        return eidolon ? [eidolon] : [];
      })
    : [];

  return {
    character,
    traces,
    eidolons: eidolons.sort((a, b) => a.rank - b.rank),
    recommendedCones: recommendedCones(body.builds),
    recommendedRelics: toRecommendedRelics(body.builds),
  };
}

/** Los conos de una vía (`apiPath`: `Rogue`). Lo demás de cada cono (pasivas, promociones) no sale del servidor. */
export function toEditorCones(body: unknown, apiPath: string): EditorCone[] | null {
  if (!isRecord(body) || !Array.isArray(body.data)) return null;
  return body.data
    .flatMap((item): EditorCone[] => {
      if (!isRecord(item) || !int(item.id) || item.id < 1 || !int(item.rarity) || item.path !== apiPath) return [];
      const name = text(item.name);
      return name ? [{ id: item.id, name, rarity: item.rarity, icon: imageOf(item.icon) }] : [];
    })
    .sort(byRarityThenName);
}

/** Los personajes del selector, con su ícono (L8). Una vía o elemento nuevos se omiten, con aviso. */
export function toPickerCharacters(body: unknown): PickerCharacter[] | null {
  if (!isRecord(body) || !Array.isArray(body.data)) return null;
  return body.data
    .flatMap((item): PickerCharacter[] => {
      if (!isRecord(item) || !int(item.id) || item.id < 1 || !int(item.rarity)) return [];
      const rawName = text(item.name);
      const path = lookup<PathId>(PATH_FROM_API, text(item.path), "Vía");
      const element = lookup<ElementId>(ELEMENT_FROM_API, text(item.element), "Elemento");
      if (!rawName || !path || !element) return [];
      return [{ id: item.id, name: characterName(rawName, path) ?? rawName, rarity: item.rarity, element, path, icon: imageOf(item.icon) }];
    })
    .sort(byRarityThenName);
}

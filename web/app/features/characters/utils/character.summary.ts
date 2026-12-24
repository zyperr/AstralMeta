import type {
  CharacterBuilds,
  CharacterSummary,
  CharacterSummaryApi,
  SummaryCardData,
  SummaryIcon,
} from "../interfaces/character.interface";
import { latestPatch } from "../../../core/utils/patch";
import { splitPrimaryBuild } from "./character.builds";

const toText = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

const toTexts = (values: unknown): string[] =>
  Array.isArray(values) ? values.map(toText).filter((text) => text !== "") : [];

/** Convierte el resumen de la API; null si no quedan pros ni contras. */
export function toCharacterSummary(
  api: CharacterSummaryApi | null | undefined,
): CharacterSummary | null {
  if (!api) return null;
  const pros = toTexts(api.pros);
  const cons = toTexts(api.cons);
  if (pros.length === 0 && cons.length === 0) return null;
  return { pros, cons, patch: toText(api.patch) || null };
}

/** Íconos de la build principal (la misma que muestra CharacterBuilds), solo los que existan. */
function toSummaryIcons(builds: CharacterBuilds): SummaryIcon[] {
  const { lightCone, relicSet, planar } = splitPrimaryBuild(builds).primary;
  const icons: SummaryIcon[] = [];
  if (lightCone) {
    const { name, icon } = lightCone;
    icons.push({ kind: "lightCone", label: "Cono de luz", name, icon, pieces: null });
  }
  if (relicSet) {
    const { name, icon } = relicSet;
    icons.push({ kind: "relicSet", label: "Set de reliquias", name, icon, pieces: 4 });
  }
  if (planar) {
    const { name, icon } = planar;
    icons.push({ kind: "planar", label: "Ornamento planetario", name, icon, pieces: 2 });
  }
  return icons;
}

/** Decide qué muestra la tarjeta Resumen; null si no hay íconos, pros ni contras. */
export function toSummaryCard(
  builds: CharacterBuilds | null,
  summary: CharacterSummary | null,
): SummaryCardData | null {
  const icons = builds ? toSummaryIcons(builds) : [];
  const pros = summary?.pros ?? [];
  const cons = summary?.cons ?? [];
  if (icons.length === 0 && pros.length === 0 && cons.length === 0) return null;
  // El parche de la build solo cuenta si la tarjeta muestra alguna de sus piezas.
  const patch = latestPatch([icons.length > 0 ? builds?.patch : null, summary?.patch]);
  return { icons, pros, cons, patch };
}

import type { TierRank } from "../../../core/utils/tier-style";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import type { TierPlace } from "../interfaces/tier-editor.interface";
import { characterDetail } from "./content-status.labels";

export function addLabel({ name, elementLabel, pathLabel }: PanelCharacter, tier: TierRank): string {
  return `Agregar ${name} (${elementLabel}, ${pathLabel}) a ${tier}`;
}

export function placedLabel(character: PanelCharacter, { tier, index }: TierPlace): string {
  return `${characterDetail(character)}, puesto ${index + 1} de ${tier}`;
}

export function placeDetail(
  { elementLabel, pathLabel }: PanelCharacter,
  { tier, index, count }: TierPlace,
): string {
  return `${elementLabel}, ${pathLabel}. Puesto ${index + 1} de ${count} en ${tier}`;
}

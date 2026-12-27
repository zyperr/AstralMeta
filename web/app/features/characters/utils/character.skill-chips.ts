import type { SkillCombat } from "../interfaces/character.interface";
import { formatNumber } from "./character.builds";

export interface SkillChip {
  label: string;
  value: string;
  /** Cómo leer el valor en voz alta, si el signo no alcanza. */
  spoken?: string;
}

export interface UltimateCost {
  amount: number | null;
  /** Falso si el personaje usa otro recurso (Acheron, Feixiao…): la API no dice cuál. */
  isEnergy: boolean;
}

/** Un personaje sin ninguna habilidad que dé energía carga su definitiva con otro recurso. */
export function usesEnergy(skills: readonly { combat: SkillCombat | null }[]): boolean {
  const known = skills.flatMap(({ combat }) => (combat ? [combat] : []));
  return known.length === 0 || known.some(({ energyGain }) => (energyGain ?? 0) > 0);
}

function breakChip({ breakMain, breakAll, breakAdjacent }: SkillCombat): SkillChip | null {
  const parts = [
    breakMain > 0 && formatNumber(breakMain),
    breakAll > 0 && `a todos ${formatNumber(breakAll)}`,
    breakAdjacent > 0 && `adyacentes ${formatNumber(breakAdjacent)}`,
  ].filter((part) => part !== false);
  return parts.length > 0 ? { label: "Ruptura", value: parts.join(" · ") } : null;
}

/** Datos de combate de una habilidad, en orden. Lo que es null o 0 no aparece. */
export function skillChips(combat: SkillCombat | null, cost: UltimateCost | null): SkillChip[] {
  const chips: SkillChip[] = [];
  if (cost?.amount) {
    chips.push({
      label: cost.isEnergy ? "Coste de energía" : "Coste",
      value: formatNumber(cost.amount),
    });
  }
  if (!combat) return chips;

  if (combat.energyGain) chips.push({ label: "Energía", value: `+${formatNumber(combat.energyGain)}` });
  const toughness = breakChip(combat);
  if (toughness) chips.push(toughness);
  if (combat.spGain) {
    chips.push({ label: "Pts. de habilidad", value: `+${formatNumber(combat.spGain)}` });
  }
  if (combat.spCost) {
    const amount = formatNumber(combat.spCost);
    chips.push({ label: "Pts. de habilidad", value: `\u2212${amount}`, spoken: `menos ${amount}` });
  }
  return chips;
}

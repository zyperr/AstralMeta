/** Rangos de prioridad compartidos (tier list y builds recomendadas). */
export type TierRank = "SS" | "S" | "A" | "B" | "C";

/** Cuadro de la etiqueta de cada tier: de más a menos intenso con los tokens de oro y latón. La letra lo distingue además del color. */
export const TIER_STYLE: Record<TierRank, string> = {
  SS: "bg-gold text-void",
  S: "bg-brass text-void",
  A: "bg-brass/60 text-void",
  B: "bg-brass/25 text-ivory",
  C: "bg-hull-2 text-mute",
};

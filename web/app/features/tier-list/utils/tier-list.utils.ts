import type { TierModeId, TierRank } from "../interfaces/tier-list.interface";

/** Rangos de mayor a menor. */
export const TIER_RANKS: readonly TierRank[] = ["SS", "S", "A", "B", "C"];

/** Orden en que se muestran las pestañas de modo. */
export const MODE_ORDER: readonly TierModeId[] = ["moc", "pure-fiction", "apocalyptic-shadow"];

export interface TierModeMeta {
  /** Nombre oficial del modo en el juego (TextMap en español). */
  label: string;
  /** Nombre corto para pantallas estrechas. */
  short: string;
  /** Valor que usa la API. */
  api: string;
}

export const MODE_META: Record<TierModeId, TierModeMeta> = {
  moc: { label: "Recuerdo turbulento", short: "Recuerdo", api: "MOC" },
  "pure-fiction": { label: "Pura ficción", short: "Ficción", api: "PURE_FICTION" },
  "apocalyptic-shadow": { label: "Espejismo apocalíptico", short: "Espejismo", api: "APOCALYPTIC_SHADOW" },
};

/** Valor de la API -> id del modo en la pantalla. */
export const MODE_FROM_API: Record<string, TierModeId> = Object.fromEntries(
  MODE_ORDER.map((id) => [MODE_META[id].api, id]),
);

/** Cuadro de la etiqueta de cada tier: de más a menos intenso con los tokens de oro y latón. La letra lo distingue además del color. */
export const TIER_STYLE: Record<TierRank, string> = {
  SS: "bg-gold text-void",
  S: "bg-brass text-void",
  A: "bg-brass/60 text-void",
  B: "bg-brass/25 text-ivory",
  C: "bg-hull-2 text-mute",
};

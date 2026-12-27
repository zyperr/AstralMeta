/** Modos de juego con tier list: única fuente de sus nombres en la web. */

export type TierModeId = "moc" | "pure-fiction" | "apocalyptic-shadow";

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

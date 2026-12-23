import { TIER_RANKS } from '../tier.constants.js';
import type { TierMode, TierRank } from '../tier.constants.js';

export interface TierCharacterSummary {
  id: number;
  name: string;
  rarity: number;
  element: string;
  path: string;
  icon: string;
  preview: string;
}

export interface TierEntry {
  tier: TierRank;
  position: number;
  character: TierCharacterSummary;
}

export interface TierModeList {
  mode: TierMode;
  patch: string | null;
  updatedAt: string | null;
  entries: TierEntry[];
}

/** Forma mínima de una fila de `character_tiers` con el personaje cargado. */
export interface TierRow {
  mode: TierMode;
  tier: TierRank;
  position: number;
  patch: string;
  updated_at: Date;
  character: TierCharacterSummary;
}

function toSummary(c: TierCharacterSummary): TierCharacterSummary {
  return {
    id: c.id,
    name: c.name,
    rarity: c.rarity,
    element: c.element,
    path: c.path,
    icon: c.icon,
    preview: c.preview,
  };
}

/**
 * Agrupa las filas por modo, siempre una entrada por cada modo pedido (en ese orden).
 * Las entradas van por tier (SS primero), luego por posición y por último por id del personaje.
 */
export function groupTierRows(
  rows: TierRow[],
  modes: readonly TierMode[],
): TierModeList[] {
  return modes.map((mode) => {
    const modeRows = rows.filter((row) => row.mode === mode);
    if (modeRows.length === 0) {
      return { mode, patch: null, updatedAt: null, entries: [] };
    }

    const newest = modeRows.reduce((acc, row) =>
      row.updated_at.getTime() > acc.updated_at.getTime() ? row : acc,
    );

    const entries = [...modeRows]
      .sort(
        (a, b) =>
          TIER_RANKS.indexOf(a.tier) - TIER_RANKS.indexOf(b.tier) ||
          a.position - b.position ||
          a.character.id - b.character.id,
      )
      .map((row) => ({
        tier: row.tier,
        position: row.position,
        character: toSummary(row.character),
      }));

    return {
      mode,
      patch: newest.patch,
      updatedAt: newest.updated_at.toISOString(),
      entries,
    };
  });
}

/** Devuelve los errores (en español) de una lista a guardar; vacía si está bien. */
export function validateTierEntries(
  entries: { characterId: number; tier: TierRank; position: number }[],
): string[] {
  const errors: string[] = [];
  const seenCharacters = new Set<number>();
  const seenPositions = new Set<string>();

  for (const { characterId, tier, position } of entries) {
    if (seenCharacters.has(characterId)) {
      const message = `El personaje ${characterId} aparece más de una vez`;
      if (!errors.includes(message)) errors.push(message);
    }
    seenCharacters.add(characterId);

    const key = `${tier}:${position}`;
    if (seenPositions.has(key)) {
      const message = `La posición ${position} está repetida en el tier ${tier}`;
      if (!errors.includes(message)) errors.push(message);
    }
    seenPositions.add(key);
  }

  return errors;
}

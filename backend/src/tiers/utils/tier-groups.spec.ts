import { describe, expect, it } from 'vitest';
import { TIER_MODES } from '../tier.constants.js';
import type { TierMode, TierRank } from '../tier.constants.js';
import { groupTierRows, validateTierEntries, type TierRow } from './tier-groups.js';

function row(
  id: number,
  mode: TierMode,
  tier: TierRank,
  position: number,
  extra: Partial<TierRow> = {},
): TierRow {
  return {
    mode,
    tier,
    position,
    patch: '3.8',
    updated_at: new Date('2026-12-01T10:00:00.000Z'),
    character: {
      id,
      name: `Personaje ${id}`,
      rarity: 5,
      element: 'Fire',
      path: 'Hunt',
      icon: `icon-${id}`,
      preview: `preview-${id}`,
    },
    ...extra,
  };
}

describe('groupTierRows', () => {
  it('ordena por tier (SS primero) y luego por posición', () => {
    const [moc] = groupTierRows(
      [
        row(1, 'MOC', 'C', 1),
        row(2, 'MOC', 'S', 2),
        row(3, 'MOC', 'SS', 1),
        row(4, 'MOC', 'S', 1),
        row(5, 'MOC', 'B', 1),
        row(6, 'MOC', 'A', 1),
      ],
      ['MOC'],
    );

    expect(moc.entries.map((e) => e.character.id)).toEqual([3, 4, 2, 6, 5, 1]);
    expect(moc.entries.map((e) => e.tier)).toEqual(['SS', 'S', 'S', 'A', 'B', 'C']);
  });

  it('desempata por id del personaje', () => {
    const [moc] = groupTierRows(
      [row(9, 'MOC', 'S', 1), row(4, 'MOC', 'S', 1)],
      ['MOC'],
    );
    expect(moc.entries.map((e) => e.character.id)).toEqual([4, 9]);
  });

  it('incluye los modos sin filas con entries vacío y patch/updatedAt nulos', () => {
    const result = groupTierRows([row(1, 'MOC', 'S', 1)], [...TIER_MODES]);

    expect(result).toHaveLength(3);
    expect(result[1]).toEqual({
      mode: 'PURE_FICTION',
      patch: null,
      updatedAt: null,
      entries: [],
    });
    expect(result[2].entries).toEqual([]);
  });

  it('respeta el orden de los modos pedidos', () => {
    const result = groupTierRows([], ['APOCALYPTIC_SHADOW', 'MOC']);
    expect(result.map((r) => r.mode)).toEqual(['APOCALYPTIC_SHADOW', 'MOC']);
  });

  it('usa la fecha máxima y el parche de la fila más reciente', () => {
    const [moc] = groupTierRows(
      [
        row(1, 'MOC', 'S', 1, { updated_at: new Date('2026-12-01T00:00:00.000Z'), patch: '3.7' }),
        row(2, 'MOC', 'S', 2, { updated_at: new Date('2026-12-10T08:30:00.000Z'), patch: '3.8' }),
        row(3, 'MOC', 'A', 1, { updated_at: new Date('2026-12-05T00:00:00.000Z'), patch: '3.7' }),
      ],
      ['MOC'],
    );

    expect(moc.updatedAt).toBe('2026-12-10T08:30:00.000Z');
    expect(moc.patch).toBe('3.8');
  });

  it('entrega solo los campos del resumen del personaje', () => {
    const [moc] = groupTierRows([row(1, 'MOC', 'S', 1)], ['MOC']);
    expect(moc.entries[0]).toEqual({
      tier: 'S',
      position: 1,
      character: {
        id: 1,
        name: 'Personaje 1',
        rarity: 5,
        element: 'Fire',
        path: 'Hunt',
        icon: 'icon-1',
        preview: 'preview-1',
      },
    });
  });
});

describe('validateTierEntries', () => {
  it('acepta una lista correcta, incluida la misma posición en tiers distintos', () => {
    expect(
      validateTierEntries([
        { characterId: 1, tier: 'SS', position: 1 },
        { characterId: 2, tier: 'S', position: 1 },
        { characterId: 3, tier: 'S', position: 2 },
      ]),
    ).toEqual([]);
  });

  it('acepta una lista vacía', () => {
    expect(validateTierEntries([])).toEqual([]);
  });

  it('detecta personajes repetidos', () => {
    expect(
      validateTierEntries([
        { characterId: 1102, tier: 'SS', position: 1 },
        { characterId: 1102, tier: 'A', position: 1 },
      ]),
    ).toEqual(['El personaje 1102 aparece más de una vez']);
  });

  it('detecta posiciones repetidas dentro del mismo tier', () => {
    expect(
      validateTierEntries([
        { characterId: 1, tier: 'S', position: 2 },
        { characterId: 2, tier: 'S', position: 2 },
      ]),
    ).toEqual(['La posición 2 está repetida en el tier S']);
  });
});

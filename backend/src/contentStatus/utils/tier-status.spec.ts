import { describe, expect, it } from 'vitest';
import { buildTierStatus, type TierGroupRow } from './tier-status.js';

const SIN_PERSONAJES = { SS: 0, S: 0, A: 0, B: 0, C: 0 };

const grupo = (datos: Partial<TierGroupRow>): TierGroupRow => ({
  mode: 'MOC',
  tier: 'S',
  patch: '3.8',
  count: 1,
  updated_at: new Date('2026-05-01T10:00:00.000Z'),
  ...datos,
});

describe('buildTierStatus', () => {
  it('sin grupos devuelve los tres modos vacíos, en orden y con todos los tiers', () => {
    const vacio = (mode: string) => ({
      mode,
      patch: null,
      updatedAt: null,
      counts: SIN_PERSONAJES,
    });

    expect(buildTierStatus([])).toEqual([
      vacio('MOC'),
      vacio('PURE_FICTION'),
      vacio('APOCALYPTIC_SHADOW'),
    ]);
  });

  it('reparte los conteos por modo y tier', () => {
    const [moc, ficcion, sombra] = buildTierStatus([
      grupo({ mode: 'APOCALYPTIC_SHADOW', tier: 'C', count: 4 }),
      grupo({ tier: 'SS', count: 2 }),
      grupo({ tier: 'B', count: 3 }),
    ]);

    expect(moc.counts).toEqual({ ...SIN_PERSONAJES, SS: 2, B: 3 });
    expect(ficcion.counts).toEqual(SIN_PERSONAJES);
    expect(sombra.counts).toEqual({ ...SIN_PERSONAJES, C: 4 });
  });

  it('toma parche y fecha del grupo actualizado más recientemente y suma los parches', () => {
    const [moc] = buildTierStatus([
      grupo({ patch: '3.7', count: 2 }),
      grupo({
        patch: '3.8',
        count: 1,
        updated_at: new Date('2026-06-02T12:30:00.000Z'),
      }),
      grupo({
        tier: 'A',
        patch: '3.6',
        updated_at: new Date('2026-04-01T00:00:00.000Z'),
      }),
    ]);

    expect(moc.patch).toBe('3.8');
    expect(moc.updatedAt).toBe('2026-06-02T12:30:00.000Z');
    expect(moc.counts).toEqual({ ...SIN_PERSONAJES, S: 3, A: 1 });
  });
});

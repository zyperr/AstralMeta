import {
  buildSkillCombatMap,
  EMPTY_SKILL_COMBAT,
  toSkillCombatData,
} from './skill-combat.js';
import type { DimbreathSkillRow } from '../../interfaces/api_interfaces/dimbreath.interfaces.js';

const row = (overrides: Partial<DimbreathSkillRow>): DimbreathSkillRow => ({
  SkillID: 1,
  Level: 1,
  ShowStanceList: [{ Value: 0 }, { Value: 0 }, { Value: 0 }],
  ...overrides,
});

describe('toSkillCombatData', () => {
  it('ataque básico de Seele (110201)', () => {
    const data = toSkillCombatData({
      SkillID: 110201,
      Level: 1,
      ShowStanceList: [{ Value: 30 }, { Value: 0 }, { Value: 0 }],
      SPBase: { Value: 20 },
      BPNeed: { Value: -1 },
      BPAdd: { Value: 1 },
    });
    expect(data).toEqual({
      energy_gain: 20,
      break_main: 10,
      break_all: 0,
      break_adjacent: 0,
      sp_cost: null,
      sp_gain: 1,
    });
  });

  it('habilidad de Seele (110202) consume puntos y no genera', () => {
    const data = toSkillCombatData({
      SkillID: 110202,
      Level: 1,
      ShowStanceList: [{ Value: 60 }, { Value: 0 }, { Value: 0 }],
      SPBase: { Value: 30 },
      BPNeed: { Value: 1 },
    });
    expect(data.sp_cost).toBe(1);
    expect(data.sp_gain).toBeNull();
    expect(data.break_main).toBe(20);
    expect(data.energy_gain).toBe(30);
  });

  it('Himeko (100302) con daño de ruptura a adyacentes', () => {
    const data = toSkillCombatData(
      row({
        SkillID: 100302,
        ShowStanceList: [{ Value: 60 }, { Value: 0 }, { Value: 30 }],
      }),
    );
    expect(data.break_main).toBe(20);
    expect(data.break_adjacent).toBe(10);
  });

  it('Herta (101302) con daño de ruptura a todos', () => {
    const data = toSkillCombatData(
      row({
        SkillID: 101302,
        ShowStanceList: [{ Value: 0 }, { Value: 30 }, { Value: 0 }],
      }),
    );
    expect(data.break_main).toBe(0);
    expect(data.break_all).toBe(10);
  });

  it('redondea a 2 decimales los valores no divisibles (130404)', () => {
    const data = toSkillCombatData(
      row({
        SkillID: 130404,
        ShowStanceList: [{ Value: 10 }, { Value: 0 }, { Value: 0 }],
      }),
    );
    expect(data.break_main).toBe(3.33);
  });

  it('devuelve null cuando faltan SPBase, BPAdd y BPNeed', () => {
    const data = toSkillCombatData(row({}));
    expect(data.energy_gain).toBeNull();
    expect(data.sp_cost).toBeNull();
    expect(data.sp_gain).toBeNull();
  });

  it('devuelve null en la ruptura si no hay ShowStanceList', () => {
    const data = toSkillCombatData({ SkillID: 1, Level: 1 });
    expect(data).toEqual(EMPTY_SKILL_COMBAT);
  });
});

describe('buildSkillCombatMap', () => {
  it('ignora filas que no son de nivel 1', () => {
    const map = buildSkillCombatMap([
      row({ SkillID: 10, Level: 2, SPBase: { Value: 99 } }),
    ]);
    expect(map.has(10)).toBe(false);
  });

  it('ignora fuentes null', () => {
    const map = buildSkillCombatMap(null, [row({ SkillID: 10 })], null);
    expect(map.size).toBe(1);
  });

  it('gana la primera aparición de un SkillID repetido', () => {
    const map = buildSkillCombatMap(
      [row({ SkillID: 10, SPBase: { Value: 20 } })],
      [row({ SkillID: 10, SPBase: { Value: 50 } })],
    );
    expect(map.get(10)?.energy_gain).toBe(20);
  });

  it('la fuente LD aporta ids que el principal no tiene', () => {
    const map = buildSkillCombatMap(
      [row({ SkillID: 10 })],
      [row({ SkillID: 1014001 })],
    );
    expect([...map.keys()].sort((a, b) => a - b)).toEqual([10, 1014001]);
  });

  it('la fuente de mnemoduendes aporta datos de combate (1140201)', () => {
    const map = buildSkillCombatMap(null, null, [
      {
        SkillID: 1140201,
        Level: 1,
        ShowStanceList: [{ Value: 30 }, { Value: 0 }, { Value: 15 }],
        SPBase: { Value: 10 },
        BPNeed: { Value: -1 },
      },
    ]);
    expect(map.get(1140201)).toEqual({
      energy_gain: 10,
      break_main: 10,
      break_all: 0,
      break_adjacent: 5,
      sp_cost: null,
      sp_gain: null,
    });
  });

  it('LD tiene prioridad sobre mnemoduendes para el mismo SkillID', () => {
    const map = buildSkillCombatMap(
      null,
      [row({ SkillID: 1140201, SPBase: { Value: 20 } })],
      [row({ SkillID: 1140201, SPBase: { Value: 50 } })],
    );
    expect(map.get(1140201)?.energy_gain).toBe(20);
  });
});

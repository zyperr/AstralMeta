import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { DraftRelic, RecommendedRelics, RelicCatalog } from "../interfaces/character-editor.interface";
import { AFFIXES_API, RELICS_API, SETS_API } from "./__fixtures__/relic-catalog";
import { toRelicCatalog } from "./relic-catalog.adapter";
import { formatStatValue } from "./stat-format";
import {
  bestPiece,
  changeRelicRarity,
  changeRelicSet,
  checkRelics,
  copyRelic,
  mainOptions,
  mainValue,
  newRelic,
  rarityChoices,
  recommendedRelic,
  recommendedRelics,
  jumpSub,
  stepSub,
  subOptions,
  subRoom,
  subPosition,
  subValues,
  toRelicView,
  upgradeBudget,
  withUpgrades,
} from "./relic-rules";

const CATALOG: RelicCatalog = toRelicCatalog(RELICS_API, SETS_API, AFFIXES_API)!;
const sub5 = (affixId: number) => CATALOG.subs.find((s) => s.group === 5 && s.affixId === affixId)!;
const REC: RecommendedRelics = {
  cavern: { setId: 108, name: "Genio de las estrellas relucientes", priority: "S" },
  planar: { setId: 309, name: "Arena rutilante", priority: "S" },
  mainStats: { HEAD: ["HPDelta"], BODY: ["CriticalDamageBase", "CriticalChanceBase"], FOOT: ["SpeedDelta"], NECK: ["QuantumAddedRatio"], OBJECT: ["EnergyRecoveryBase"] },
};
const body = (over: Partial<DraftRelic> = {}): DraftRelic => ({ slot: "BODY", id: 61083, level: 15, main: 5, subs: [], ...over });

describe("piezas: la de la ranura, la rareza y el set (Diseño T10)", () => {
  it("rareza 5 por defecto; las rarezas posibles del set en esa ranura, de mayor a menor", () => {
    expect(rarityChoices(CATALOG, 108, "BODY")).toEqual([5, 4, 3, 2]);
    expect(rarityChoices(CATALOG, 108, "HAND")).toEqual([5]);
    expect(rarityChoices(CATALOG, 999, "BODY")).toEqual([]);
  });

  it("con dos piezas de la misma ranura y rareza usa la de más stats principales posibles", () => {
    expect(bestPiece(CATALOG, 101, "BODY", 4)?.id).toBe(51013);
    expect(mainOptions(CATALOG, bestPiece(CATALOG, 101, "BODY", 4)!)).toHaveLength(7);
    expect(bestPiece(CATALOG, 101, "HEAD", 4)).toBeNull();
  });

  it("los principales son los del grupo de esa pieza; los substats, los de su grupo", () => {
    const piece = bestPiece(CATALOG, 108, "HEAD", 5)!;
    expect(mainOptions(CATALOG, piece).map((m) => m.property)).toEqual(["HPDelta"]);
    expect(subOptions(CATALOG, piece)).toHaveLength(12);
    expect(subOptions(CATALOG, piece).every((s) => s.group === 5)).toBe(true);
  });

  it("el valor del principal es base + paso × nivel", () => {
    const hp = mainOptions(CATALOG, bestPiece(CATALOG, 108, "HEAD", 5)!)[0];
    expect(mainValue(hp, 15)).toBeCloseTo(705.6, 1);
    expect(mainValue(hp, 0)).toBeCloseTo(112.896, 3);
  });
});

describe("mejoras: 0 a 5 y el tope a +15 (L24, L26)", () => {
  it("5 estrellas a +15: 4 substats y 5 mejoras (4 si empezó con 3 substats)", () => {
    expect(upgradeBudget(5, 15, [])).toEqual({ maxSubs: 4, cap: 5, capIfFewer: 4, used: 0 });
  });

  it("cuenta las mejoras como cantidad - 1", () => {
    const subs = [{ affixId: 8, count: 3, steps: 2 }, { affixId: 9, count: 2, steps: 0 }, { affixId: 7, count: 1, steps: 0 }];
    expect(upgradeBudget(5, 15, subs).used).toBe(3);
  });

  it("a +0 no hay mejoras; con menos rareza hay menos substats", () => {
    expect(upgradeBudget(5, 0, [])).toMatchObject({ maxSubs: 4, cap: 0, capIfFewer: null });
    expect(upgradeBudget(4, 12, [])).toMatchObject({ maxSubs: 4, cap: 3, capIfFewer: 2 });
    expect(upgradeBudget(2, 0, [])).toMatchObject({ maxSubs: 1, cap: 0 });
    expect(upgradeBudget(3, 9, [])).toMatchObject({ maxSubs: 4, cap: 1 });
  });
});

describe("valores posibles de un substat (R39)", () => {
  const crit = sub5(8);

  it("recorre de menor a mayor todas las combinaciones de 1 a 6 apariciones, sin repetir", () => {
    const values = subValues(crit);
    expect(values[0]).toMatchObject({ count: 1, steps: 0 });
    expect(values[0].value).toBeCloseTo(0.02592, 6);
    expect(values[1]).toMatchObject({ count: 1, steps: 1 });
    expect(values[3]).toMatchObject({ count: 2, steps: 0 });
    expect(values.at(-1)).toMatchObject({ count: 6, steps: 12 });
    for (let i = 1; i < values.length; i += 1) expect(values[i].value).toBeGreaterThan(values[i - 1].value);
  });

  it("+ y - van al valor posible siguiente o anterior, y frenan en los bordes", () => {
    const start = { affixId: 8, count: 1, steps: 2 };
    expect(stepSub(start, crit, 1)).toEqual({ affixId: 8, count: 2, steps: 0 });
    expect(stepSub(start, crit, -1)).toEqual({ affixId: 8, count: 1, steps: 1 });
    expect(stepSub({ affixId: 8, count: 1, steps: 0 }, crit, -1)).toEqual({ affixId: 8, count: 1, steps: 0 });
    expect(stepSub({ affixId: 8, count: 6, steps: 12 }, crit, 1)).toEqual({ affixId: 8, count: 6, steps: 12 });
  });

  it("'Mejoras' elige la cantidad (0 a 5) y conserva la proporción de pasos", () => {
    expect(withUpgrades({ affixId: 8, count: 1, steps: 0 }, crit, 2)).toEqual({ affixId: 8, count: 3, steps: 0 });
    expect(withUpgrades({ affixId: 8, count: 1, steps: 2 }, crit, 1)).toEqual({ affixId: 8, count: 2, steps: 4 });
    expect(withUpgrades({ affixId: 8, count: 4, steps: 4 }, crit, 1)).toEqual({ affixId: 8, count: 2, steps: 2 });
    expect(withUpgrades({ affixId: 8, count: 1, steps: 0 }, crit, 9)).toEqual({ affixId: 8, count: 6, steps: 0 });
  });
});

describe("tope de mejoras de la pieza al recorrer los valores (L50)", () => {
  const crit = sub5(8);

  it("el margen de un substat: lo que le queda a la pieza más lo que ya tiene; nunca menos que lo que tiene", () => {
    const subs = [{ affixId: 8, count: 3, steps: 0 }, { affixId: 9, count: 2, steps: 0 }];
    // A +15 caben 5 y hay 3 cargadas: a la primera le quedan 2 más (4 en total).
    expect(subRoom(5, 15, subs, 0)).toBe(4);
    expect(subRoom(5, 15, subs, 1)).toBe(3);
    // Pasada del tope: no puede subir, pero tampoco queda por debajo de lo que tiene.
    const over = [{ affixId: 8, count: 5, steps: 0 }, { affixId: 9, count: 3, steps: 0 }];
    expect(subRoom(5, 15, over, 0)).toBe(4);
    expect(subRoom(5, 15, over, 1)).toBe(2);
  });

  it("+ recorre todos los valores pero frena cuando el siguiente pasaría el máximo; - siempre baja", () => {
    const at = { affixId: 8, count: 2, steps: 4 };
    // Siguiente valor: 3 apariciones (2 mejoras). Con margen 1 no se puede.
    expect(stepSub(at, crit, 1, 1)).toBe(at);
    expect(stepSub(at, crit, 1, 2)).toEqual({ affixId: 8, count: 3, steps: 0 });
    // Dentro de la misma cantidad se puede seguir subiendo aunque no haya margen.
    const lower = { affixId: 8, count: 2, steps: 1 };
    expect(stepSub(lower, crit, 1, 1)).toEqual({ affixId: 8, count: 2, steps: 2 });
    expect(stepSub(at, crit, -1, 0)).toEqual({ affixId: 8, count: 2, steps: 3 });
  });

  it("Re Pág / Av Pág saltan una mejora entera, con el mismo tope y frenando en los extremos", () => {
    const start = { affixId: 8, count: 2, steps: 1 };
    expect(jumpSub(start, crit, 1, 5)).toEqual({ affixId: 8, count: 3, steps: 0 });
    expect(jumpSub(start, crit, -1, 5)).toEqual({ affixId: 8, count: 1, steps: 2 });
    expect(jumpSub(start, crit, 1, 1)).toBe(start);
    expect(jumpSub({ affixId: 8, count: 1, steps: 0 }, crit, -1, 5).count).toBe(1);
    const top = { affixId: 8, count: 6, steps: 12 };
    expect(jumpSub(top, crit, 1, 5)).toBe(top);
    expect(jumpSub({ affixId: 8, count: 6, steps: 3 }, crit, 1, 5)).toEqual({ affixId: 8, count: 6, steps: 3 });
  });

  it("con cualquier afijo y margen, subir nunca baja el valor, bajar nunca lo sube y el tope no se pasa", () => {
    const valueOf = (affix: (typeof CATALOG.subs)[number], sub: { count: number; steps: number }) => affix.base * sub.count + affix.step * sub.steps;
    const wrong: string[] = [];
    for (const affix of CATALOG.subs) {
      for (let count = 1; count <= 6; count += 1) {
        for (let steps = 0; steps <= affix.stepsPerUpgrade * count; steps += 1) {
          for (let room = 0; room <= 5; room += 1) {
            const sub = { affixId: affix.affixId, count, steps };
            for (const [name, move] of [["paso", stepSub], ["salto", jumpSub]] as const) {
              for (const delta of [1, -1] as const) {
                const next = move(sub, affix, delta, room);
                const diff = (valueOf(affix, next) - valueOf(affix, sub)) * delta;
                if (next !== sub && diff <= 1e-9) wrong.push(`${name} ${delta} ${affix.property} ${affix.group}: ${count}/${steps} -> ${next.count}/${next.steps}`);
                if (next.count - 1 > Math.max(room, count - 1)) wrong.push(`tope ${name} ${delta} ${affix.property}: ${count}/${steps}, margen ${room} -> ${next.count}`);
              }
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("con el margen justo, + llega hasta el mayor valor que se ve de esas mejoras aunque otra cantidad quede en el medio", () => {
    const shown = (affix: (typeof CATALOG.subs)[number], sub: { count: number; steps: number }) =>
      formatStatValue({ property: affix.property, value: affix.base * sub.count + affix.step * sub.steps, isPercent: affix.isPercent });
    for (const affix of CATALOG.subs) {
      for (let room = 0; room <= 5; room += 1) {
        let sub = { affixId: affix.affixId, count: 1, steps: 0 };
        for (let i = 0; i < 200; i += 1) sub = stepSub(sub, affix, 1, room);
        expect(shown(affix, sub)).toBe(shown(affix, { count: room + 1, steps: affix.stepsPerUpgrade * (room + 1) }));
      }
    }
  });

  it("'Mejoras' no pasa del margen, pero bajar siempre se puede", () => {
    expect(withUpgrades({ affixId: 8, count: 1, steps: 0 }, crit, 5, 2)).toEqual({ affixId: 8, count: 3, steps: 0 });
    expect(withUpgrades({ affixId: 8, count: 4, steps: 0 }, crit, 1, 2).count).toBe(2);
    expect(withUpgrades({ affixId: 8, count: 4, steps: 0 }, crit, 5, 2).count).toBe(4);
  });
});

describe("- y + no mezclan las mejoras (L53, Diseño T13)", () => {
  const atk = CATALOG.subs.find((s) => s.group === 5 && s.property === "AttackDelta")!;
  const shownOf = (affix: (typeof CATALOG.subs)[number], sub: { count: number; steps: number }) =>
    formatStatValue({ property: affix.property, value: affix.base * sub.count + affix.step * sub.steps, isPercent: affix.isPercent });
  const at = (count: number, steps: number) => ({ affixId: atk.affixId, count, steps });

  it("ATQ: de 82 a 84 sigue en la misma cantidad y el paso siguiente sube a 5 apariciones, sin volver a 4", () => {
    const first = stepSub(at(4, 7), atk, 1);
    expect([first.count, first.steps, shownOf(atk, first)]).toEqual([4, 8, "84"]);
    const second = stepSub(first, atk, 1);
    expect(second.count).toBe(5);
    expect(shownOf(atk, second)).toBe("86");
    // Bajar: primero el paso de esta cantidad (84 con 5 apariciones) y recién después la cantidad anterior (82).
    const down = stepSub(second, atk, -1);
    expect([down.count, shownOf(atk, down)]).toEqual([5, "84"]);
    const downAgain = stepSub(down, atk, -1);
    expect([downAgain.count, downAgain.steps, shownOf(atk, downAgain)]).toEqual([4, 7, "82"]);
  });

  it("ATQ: 101, 103 y 105 se recorren en la misma cantidad (5 apariciones)", () => {
    const shown: string[] = [];
    let sub = at(5, 7);
    for (let i = 0; i < 3; i += 1) {
      sub = stepSub(sub, atk, 1);
      expect(sub.count).toBe(5);
      shown.push(shownOf(atk, sub)!);
    }
    expect(shown).toEqual(["101", "103", "105"]);
    // Recién acá, sin más pasos en la cantidad, pasa a 6 apariciones y sigue subiendo.
    const next = stepSub(sub, atk, 1);
    expect(next.count).toBe(6);
    expect(shownOf(atk, next)).toBe("107");
  });

  it("con cualquier afijo, cantidad, paso y margen: + nunca baja la cantidad ni el valor, - nunca los sube, y cada toque cambia lo que se ve", () => {
    const wrong: string[] = [];
    for (const affix of CATALOG.subs) {
      for (let count = 1; count <= 6; count += 1) {
        for (let steps = 0; steps <= affix.stepsPerUpgrade * count; steps += 1) {
          for (let room = 0; room <= 5; room += 1) {
            const sub = { affixId: affix.affixId, count, steps };
            for (const delta of [1, -1] as const) {
              const next = stepSub(sub, affix, delta, room);
              if (next === sub) continue;
              const where = `${delta} ${affix.property} g${affix.group} ${count}/${steps} margen ${room} -> ${next.count}/${next.steps}`;
              if ((next.count - count) * delta < 0) wrong.push(`cantidad al revés: ${where}`);
              if ((affix.base * next.count + affix.step * next.steps - (affix.base * count + affix.step * steps)) * delta <= 0) wrong.push(`valor al revés: ${where}`);
              if (shownOf(affix, next) === shownOf(affix, sub)) wrong.push(`mismo número a la vista: ${where}`);
              if (next.count - 1 > Math.max(room, count - 1)) wrong.push(`tope: ${where}`);
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("recorrer todo con +: cada toque cambia lo que se ve, la cantidad no baja y llega al mayor valor que admite el margen (Velocidad: 10,4 con 3 mejoras)", () => {
    const wrong: string[] = [];
    for (const affix of CATALOG.subs) {
      for (let room = 0; room <= 5; room += 1) {
        let sub = { affixId: affix.affixId, count: 1, steps: 0 };
        for (let i = 0; i < 300; i += 1) {
          const next = stepSub(sub, affix, 1, room);
          if (next === sub) break;
          if (next.count < sub.count) wrong.push(`+ bajó la cantidad ${affix.property} g${affix.group} margen ${room}`);
          if (shownOf(affix, next) === shownOf(affix, sub)) wrong.push(`+ repite ${affix.property} g${affix.group} margen ${room}`);
          sub = next;
        }
        const top = { count: room + 1, steps: affix.stepsPerUpgrade * (room + 1) };
        if (shownOf(affix, sub) !== shownOf(affix, top)) wrong.push(`no llega al máximo ${affix.property} g${affix.group} margen ${room}: ${shownOf(affix, sub)} de ${shownOf(affix, top)}`);
      }
    }
    expect(wrong).toEqual([]);
    const speed = CATALOG.subs.find((s) => s.group === 5 && s.property === "SpeedDelta")!;
    let sub = { affixId: speed.affixId, count: 1, steps: 0 };
    for (let i = 0; i < 300; i += 1) sub = stepSub(sub, speed, 1, 3);
    expect(shownOf(speed, sub)).toBe("10,4");
    expect(sub.count).toBe(4);
  });

  it("recorrer todo con -: llega al menor valor (1 aparición, sin pasos) sin subir nunca la cantidad", () => {
    for (const affix of CATALOG.subs) {
      let sub = { affixId: affix.affixId, count: 6, steps: affix.stepsPerUpgrade * 6 };
      for (let i = 0; i < 300; i += 1) {
        const next = stepSub(sub, affix, -1, 0);
        if (next === sub) break;
        expect(next.count).toBeLessThanOrEqual(sub.count);
        sub = next;
      }
      expect(sub).toEqual({ affixId: affix.affixId, count: 1, steps: 0 });
    }
  });

  it("la posición (aria-valuenow) sube con cada + y baja con cada -, del 0 al máximo, sin saltos atrás", () => {
    for (const affix of CATALOG.subs) {
      let sub = { affixId: affix.affixId, count: 1, steps: 0 };
      expect(subPosition(affix, sub).index).toBe(0);
      let last = 0;
      for (let i = 0; i < 300; i += 1) {
        const next = stepSub(sub, affix, 1, 5);
        if (next === sub) break;
        const { index } = subPosition(affix, next);
        expect(index).toBeGreaterThan(last);
        last = index;
        sub = next;
      }
      expect(subPosition(affix, sub).index).toBe(subPosition(affix, sub).max);
    }
  });
});

describe("piezas nuevas, set y rareza (Diseño T10)", () => {
  it("una pieza nueva: rareza 5, nivel al tope, el principal recomendado y sin substats", () => {
    expect(newRelic(CATALOG, "BODY", 108, REC)).toEqual({ slot: "BODY", id: 61083, level: 15, main: 5, subs: [] });
    // Sin recomendación válida para esa pieza, el primero posible.
    expect(newRelic(CATALOG, "BODY", 108, undefined)?.main).toBe(1);
    expect(newRelic(CATALOG, "HEAD", 999, REC)).toBeNull();
  });

  it("cambiar el set cambia la pieza y conserva nivel, principal y substats si existen en la nueva", () => {
    const relic = body({ subs: [{ affixId: 8, count: 2, steps: 1 }] });
    const changed = changeRelicSet(CATALOG, relic, 101, REC);
    expect(changed).toEqual({ ...relic, id: 61013 });
  });

  it("una pieza guardada conserva su id mientras no cambie el set ni la rareza", () => {
    const saved = body({ id: 55001, main: 1, level: 12 });
    expect(changeRelicSet(CATALOG, saved, 101, REC)).toBe(saved);
  });

  it("cambiar la rareza conserva los substats y recorta nivel y mejoras, y dice qué recortó", () => {
    const relic = body({
      main: 5,
      subs: [
        { affixId: 8, count: 3, steps: 6 },
        { affixId: 9, count: 2, steps: 1 },
        { affixId: 7, count: 2, steps: 0 },
        { affixId: 1, count: 1, steps: 2 },
      ],
    });
    const { relic: to3, trim } = changeRelicRarity(CATALOG, relic, 3);
    expect(to3.id).toBe(41083);
    expect(to3.level).toBe(9);
    expect(to3.subs.map((s) => s.affixId)).toEqual([8, 9, 7, 1]);
    expect(to3.subs.reduce((n, s) => n + s.count - 1, 0)).toBe(1);
    expect(trim).toEqual({ rarity: 3, level: { from: 15, to: 9 }, subs: 0, upgrades: 3, main: true });
    // Daño CRIT no existe en el torso de 3 estrellas: queda el primero posible.
    expect(to3.main).toBe(1);
  });

  it("subir la rareza no recorta nada", () => {
    const relic = { slot: "BODY" as const, id: 41083, level: 9, main: 4, subs: [{ affixId: 8, count: 2, steps: 0 }] };
    const { relic: to5, trim } = changeRelicRarity(CATALOG, relic, 5);
    expect(to5).toEqual({ ...relic, id: 61083 });
    expect(trim).toBeNull();
  });

  it("una rareza que el set no tiene en esa ranura no cambia nada", () => {
    const relic = body();
    expect(changeRelicRarity(CATALOG, { ...relic, slot: "HAND", id: 61082, main: 1 }, 4).relic.id).toBe(61082);
  });

  it("copiar: la misma ranura, una copia independiente y solo si la pieza está en el catálogo", () => {
    const source = body({ subs: [{ affixId: 8, count: 2, steps: 1 }] });
    const copy = copyRelic(CATALOG, "BODY", source)!;
    expect(copy).toEqual(source);
    expect(copy).not.toBe(source);
    expect(copy.subs[0]).not.toBe(source.subs[0]);
    expect(copyRelic(CATALOG, "HEAD", source)).toBeNull();
    expect(copyRelic(CATALOG, "BODY", body({ id: 1 }))).toBeNull();
  });
});

describe("build recomendada (R37, L37, L48)", () => {
  it("sets por id, principal por propiedad en el grupo de la pieza, rareza 5, nivel al tope y sin substats", () => {
    expect(recommendedRelic(CATALOG, "BODY", REC)).toEqual({ slot: "BODY", id: 61083, level: 15, main: 5, subs: [] });
    expect(recommendedRelic(CATALOG, "FOOT", REC)).toEqual({ slot: "FOOT", id: 61084, level: 15, main: 4, subs: [] });
    expect(recommendedRelic(CATALOG, "NECK", REC)).toEqual({ slot: "NECK", id: 63095, level: 15, main: 4, subs: [] });
  });

  it("cabeza y manos tienen un solo principal: se usa aunque no esté en la recomendación", () => {
    expect(recommendedRelic(CATALOG, "HAND", REC)).toEqual({ slot: "HAND", id: 61082, level: 15, main: 1, subs: [] });
  });

  it("sin un principal recomendado que exista en la pieza, la ranura queda vacía (no se inventa)", () => {
    expect(recommendedRelic(CATALOG, "OBJECT", REC)).toBeNull();
  });

  it("todas las ranuras en orden; sin build, ninguna", () => {
    expect(recommendedRelics(CATALOG, REC).map((r) => r.slot)).toEqual(["HEAD", "HAND", "BODY", "FOOT", "NECK"]);
    expect(recommendedRelics(CATALOG, { cavern: null, planar: null, mainStats: {} })).toEqual([]);
  });
});

describe("la pieza como se ve: nombre, set y valores calculados", () => {
  it("con el catálogo arma nombre, rareza, set y valores", () => {
    const view = toRelicView(CATALOG, body({ subs: [{ affixId: 8, count: 2, steps: 1 }] }), undefined);
    expect(view).toMatchObject({ slot: "BODY", id: 61083, noData: false, name: "Traje del genio", rarity: 5, level: 15 });
    expect(view.set).toMatchObject({ id: 108, name: "Genio de las estrellas relucientes", isPlanar: false });
    expect(view.main).toMatchObject({ affixId: 5, property: "CriticalDamageBase", isPercent: true, noData: false });
    expect(view.main.value).toBeCloseTo(0.10368 + 0.036288 * 15, 6);
    expect(view.subs[0]).toMatchObject({ affixId: 8, count: 2, upgrades: 1, noData: false });
    expect(view.subs[0].value).toBeCloseTo(0.02592 * 2 + 0.00324, 6);
  });

  it("una pieza que el catálogo no tiene se ve con lo guardado y sin datos: nunca se inventa", () => {
    const view = toRelicView(CATALOG, body({ id: 1 }), undefined);
    expect(view).toMatchObject({ id: 1, noData: true, name: null, rarity: null, set: null });
    expect(view.main).toMatchObject({ noData: true, value: null });
  });
});

/* ---------- Reglas del servidor para las reliquias: los mismos casos que corre el backend ---------- */

interface RelicCases {
  catalogo: typeof import("./__fixtures__/relic-catalog");
  casos: { nombre: string; reliquias: { ranura: string; id: number; nivel: number; principal: number; substats?: { afijoId: number; cantidad: number; mejoras: number }[] }[]; esperado: { campos: string[] } }[];
}

const shared = JSON.parse(
  readFileSync(new URL("../../../../../backend/test/fixtures/build-rules.cases.json", import.meta.url), "utf8"),
) as { reliquias: { catalogo: { relics: unknown; sets: unknown; affixes: unknown }; casos: RelicCases["casos"] } };

describe("reglas de las reliquias: los casos compartidos con el backend", () => {
  const catalog = toRelicCatalog(shared.reliquias.catalogo.relics, shared.reliquias.catalogo.sets, shared.reliquias.catalogo.affixes)!;

  it("el catálogo de los casos se lee entero", () => {
    expect(catalog).not.toBeNull();
    expect(shared.reliquias.casos.length).toBeGreaterThan(10);
  });

  it.each(shared.reliquias.casos.map((c) => [c.nombre, c] as const))("%s", (_name, caso) => {
    const relics = caso.reliquias.map((r) => ({
      slot: r.ranura as DraftRelic["slot"],
      id: r.id,
      level: r.nivel,
      main: r.principal,
      subs: (r.substats ?? []).map((s) => ({ affixId: s.afijoId, count: s.cantidad, steps: s.mejoras })),
    }));
    expect([...new Set(checkRelics(catalog, relics).map((p) => p.campo))].sort()).toEqual(caso.esperado.campos);
  });
});

describe("checkRelics: mensajes claros con la ranura", () => {
  it("un substat que repite el principal lo dice con su nombre", () => {
    const problems = checkRelics(CATALOG, [body({ main: 4, subs: [{ affixId: 8, count: 1, steps: 0 }] })]);
    expect(problems).toEqual([{ campo: "reliquias.BODY.substats.8", mensaje: "Torso: Prob. CRIT ya es el stat principal. Cambiá uno de los dos." }]);
  });

  it("de más mejoras: cuántas caben y qué hacer", () => {
    const subs = [{ affixId: 8, count: 4, steps: 0 }, { affixId: 7, count: 4, steps: 0 }];
    const problems = checkRelics(CATALOG, [body({ subs })]);
    expect(problems).toEqual([
      { campo: "reliquias.BODY.substats", mensaje: "Torso: los substats suman 6 mejoras y a +15 caben 5. Bajá las mejoras de un substat o subí el nivel de la pieza." },
    ]);
  });

  it("una pieza que el catálogo no tiene: el mismo aviso que bloquea el guardado", () => {
    expect(checkRelics(CATALOG, [body({ id: 1 })])).toEqual([
      { campo: "reliquias.BODY.id", mensaje: "La pieza de Torso (BODY) (id 1) todavía no está en el catálogo de AstralMeta." },
    ]);
  });

  it("menos mejoras o substats que los del juego no es un problema (R28, L26)", () => {
    expect(checkRelics(CATALOG, [body({ subs: [{ affixId: 8, count: 1, steps: 0 }] })])).toEqual([]);
  });
});

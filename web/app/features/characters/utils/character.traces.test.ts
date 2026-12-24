import { afterEach, describe, expect, it, vi } from "vitest";
import type { SkillTreeApi, TraceBonus } from "../interfaces/character.interface";
import { formatTraceTotal, toCharacterTraces } from "./character.traces";

const KAFKA = 1005;

type Property = { type: string; value: number };

function tree(
  id: number,
  anchor: number,
  extra: Partial<SkillTreeApi> & { promotion?: number; properties?: Property[] } = {},
): SkillTreeApi {
  const { promotion = 0, properties, ...rest } = extra;
  return {
    id,
    anchor: `Point${String(anchor).padStart(2, "0")}`,
    max_level: 1,
    pre_points: [],
    icon: `${id}.png`,
    levels: [{ level: 0, promotion, properties, materials: [] }],
    ...rest,
  };
}

const atk = (value: number): Property => ({ type: "AttackAddedRatio", value });
const hit = (value: number): Property => ({ type: "StatusProbabilityBase", value });
const hp = (value: number): Property => ({ type: "HPAddedRatio", value });

function major(id: number, anchor: number, promotion: number, extra: Partial<SkillTreeApi>): SkillTreeApi {
  return tree(id, anchor, { promotion, ...extra });
}

function minor(id: number, anchor: number, property: Property, name: string, icon: string): SkillTreeApi {
  return tree(id, anchor, { name, desc: "", params: [], icon, properties: [property] });
}

const SAQUEO =
  "Cuando se elimina a un enemigo afectado por Electrocución, Kafka recupera #1[i] pts. de energía adicionales.";

/** Rastros reales de Kafka (resumidos). `base` es el id del personaje: "1005" o "11005" (mejorada). */
function kafkaTrees(base: number): SkillTreeApi[] {
  const id = (suffix: number) => base * 1000 + suffix;
  const atkName = "Bonificación de ATQ";
  const hitName = "Bonificación de acierto de efecto";
  const hpName = "Bonificación de PV";
  return [
    major(id(101), 6, 2, { name: "Tortura", desc: "Los enemigos reciben daño de Electrocución.", params: [] }),
    major(id(102), 7, 4, { name: "Saqueo", desc: SAQUEO, params: [[5]] }),
    major(id(103), 8, 6, { name: "Espinas", desc: "La probabilidad base aumenta en un #1[i]%.", params: [[0.3]] }),
    minor(id(201), 9, atk(0.04), atkName, "atk.png"),
    minor(id(202), 10, hit(0.04), hitName, "hit.png"),
    minor(id(203), 11, atk(0.04), atkName, "atk.png"),
    minor(id(204), 12, hp(0.04), hpName, "hp.png"),
    minor(id(205), 13, atk(0.06), atkName, "atk.png"),
    minor(id(206), 14, hit(0.06), hitName, "hit.png"),
    minor(id(207), 15, atk(0.06), atkName, "atk.png"),
    minor(id(208), 16, hp(0.06), hpName, "hp.png"),
    minor(id(209), 17, hit(0.08), hitName, "hit.png"),
    minor(id(210), 18, atk(0.08), atkName, "atk.png"),
  ];
}

const KAFKA_BONUSES: TraceBonus[] = [
  { type: "AttackAddedRatio", label: "ATQ", icon: "atk.png", total: 0.28, isPercent: true },
  { type: "StatusProbabilityBase", label: "Acierto", icon: "hit.png", total: 0.18, isPercent: true },
  { type: "HPAddedRatio", label: "PV", icon: "hp.png", total: 0.1, isPercent: true },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("toCharacterTraces: rastros mayores", () => {
  it("arma los tres con su valor, ícono y ascensión", () => {
    const { normal } = toCharacterTraces(KAFKA, kafkaTrees(KAFKA));
    expect(normal?.major.map((t) => t.requiredAscension)).toEqual([2, 4, 6]);
    expect(normal?.major[1]).toEqual({
      id: 1005102,
      name: "Saqueo",
      desc: SAQUEO,
      params: [5],
      icon: "1005102.png",
      requiredAscension: 4,
    });
    expect(normal?.major[0].params).toEqual([]);
  });

  it("los ordena por anchor", () => {
    const { normal } = toCharacterTraces(KAFKA, kafkaTrees(KAFKA).reverse());
    expect(normal?.major.map((t) => t.name)).toEqual(["Tortura", "Saqueo", "Espinas"]);
  });

  it("omite el que no tiene nombre o descripción", () => {
    const { normal } = toCharacterTraces(KAFKA, [
      major(1005101, 6, 2, { name: null, desc: "Texto." }),
      major(1005102, 7, 4, { name: "Saqueo", desc: "   " }),
      major(1005103, 8, 6, { name: "Espinas", desc: "Texto." }),
    ]);
    expect(normal?.major.map((t) => t.name)).toEqual(["Espinas"]);
    expect(normal?.bonuses).toEqual([]);
    expect(normal?.minorCount).toBe(0);
  });

  it("deja requiredAscension en null sin promoción", () => {
    const { normal } = toCharacterTraces(KAFKA, [
      major(1005101, 6, 0, { name: "Uno", desc: "Texto." }),
      major(1005102, 7, 0, { name: "Dos", desc: "Texto.", levels: [] }),
    ]);
    expect(normal?.major.map((t) => t.requiredAscension)).toEqual([null, null]);
    expect(normal?.major[0].params).toEqual([]);
  });

  it("cambia {NICKNAME} sin perder el resto y deja el género crudo", () => {
    const { normal } = toCharacterTraces(KAFKA, [
      major(1005101, 6, 2, {
        name: "Ayuda de {NICKNAME}",
        desc: "Cuando {NICKNAME} ataca, {F#ella}{M#él} gana #1[i].",
      }),
    ]);
    expect(normal?.major[0].name).toBe("Ayuda de Trazacaminos");
    expect(normal?.major[0].desc).toBe("Cuando Trazacaminos ataca, {F#ella}{M#él} gana #1[i].");
  });
});

describe("toCharacterTraces: bonus menores", () => {
  it("suma por propiedad en orden de aparición", () => {
    const { normal } = toCharacterTraces(KAFKA, kafkaTrees(KAFKA).reverse());
    expect(normal?.bonuses).toEqual(KAFKA_BONUSES);
    expect(normal?.minorCount).toBe(10);
  });

  it("no exige nombre ni descripción (backends viejos)", () => {
    const old = kafkaTrees(KAFKA).map((t) => ({
      id: t.id,
      anchor: t.anchor,
      max_level: t.max_level,
      pre_points: t.pre_points,
      icon: t.icon,
      levels: t.levels,
    }));
    const { normal } = toCharacterTraces(KAFKA, old);
    expect(normal?.major).toEqual([]);
    expect(normal?.bonuses).toEqual(KAFKA_BONUSES);
  });

  it("trata la VEL como valor plano", () => {
    const { normal } = toCharacterTraces(KAFKA, [
      tree(1005201, 9, { properties: [{ type: "SpeedDelta", value: 2 }] }),
      tree(1005202, 10, { properties: [{ type: "SpeedDelta", value: 3 }] }),
      tree(1005203, 11, { properties: [{ type: "SpeedDelta", value: 4 }] }),
    ]);
    expect(normal?.bonuses).toEqual([
      { type: "SpeedDelta", label: "VEL", icon: "1005201.png", total: 9, isPercent: false },
    ]);
  });

  it("etiqueta el daño elemental, la RES de efecto y la Exultación", () => {
    const { normal } = toCharacterTraces(KAFKA, [
      tree(1005201, 9, { properties: [{ type: "ThunderAddedRatio", value: 0.032 }] }),
      tree(1005202, 10, { properties: [{ type: "StatusResistanceBase", value: 0.04 }] }),
      tree(1005203, 11, { properties: [{ type: "ElationDamageAddedRatioBase", value: 0.04 }] }),
    ]);
    expect(normal?.bonuses.map((b) => b.label)).toEqual([
      "Daño Rayo",
      "RES de efecto",
      "Daño de Exultación",
    ]);
  });

  it("omite un tipo desconocido sin nombre y usa el nombre si lo trae", () => {
    const raro = [{ type: "RaroBase", value: 0.04 }];
    const sinNombre = toCharacterTraces(KAFKA, [tree(1005201, 9, { properties: raro })]);
    expect(sinNombre.normal).toBeNull();

    const conNombre = toCharacterTraces(KAFKA, [
      tree(1005201, 9, { name: "Bonificación rara", properties: raro }),
    ]);
    expect(conNombre.normal?.bonuses[0].label).toBe("Bonificación rara");
  });

  it("ignora valores no finitos y solo cuenta los rastros que suman", () => {
    const { normal } = toCharacterTraces(KAFKA, [
      tree(1005201, 9, { properties: [atk(Number.NaN)] }),
      tree(1005202, 10, { properties: [atk(0.04)] }),
      tree(1005203, 11, {}),
    ]);
    expect(normal?.bonuses[0].total).toBe(0.04);
    expect(normal?.bonuses[0].icon).toBe("1005202.png");
    expect(normal?.minorCount).toBe(1);
  });
});

describe("toCharacterTraces: sets", () => {
  it("separa el set mejorado sin duplicar el normal", () => {
    const enhancedTrees = kafkaTrees(11005).map((t) =>
      t.anchor === "Point08"
        ? { ...t, desc: "Se recupera un #1[i]% del daño.", params: [[0.8]] }
        : t,
    );
    const { normal, enhanced } = toCharacterTraces(KAFKA, [...kafkaTrees(KAFKA), ...enhancedTrees]);
    expect(normal?.major.map((t) => t.id)).toEqual([1005101, 1005102, 1005103]);
    expect(normal?.bonuses).toEqual(KAFKA_BONUSES);
    expect(normal?.minorCount).toBe(10);
    expect(enhanced?.major.map((t) => t.id)).toEqual([11005101, 11005102, 11005103]);
    expect(enhanced?.major[2].params).toEqual([0.8]);
    expect(enhanced?.bonuses).toEqual(KAFKA_BONUSES);
    expect(enhanced?.minorCount).toBe(10);
  });

  it("cuenta una sola vez un anchor repetido dentro del set", () => {
    const trees = kafkaTrees(KAFKA);
    const { normal, enhanced } = toCharacterTraces(KAFKA, [...trees, ...trees]);
    expect(normal?.major).toHaveLength(3);
    expect(normal?.bonuses).toEqual(KAFKA_BONUSES);
    expect(normal?.minorCount).toBe(10);
    expect(enhanced).toBeNull();
  });

  it("omite con aviso un prefijo desconocido", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = toCharacterTraces(KAFKA, [tree(9999201, 9, { properties: [atk(0.04)] })]);
    expect(result).toEqual({ normal: null, enhanced: null });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("es null sin rastros mayores ni menores", () => {
    expect(toCharacterTraces(KAFKA, [])).toEqual({ normal: null, enhanced: null });
    expect(toCharacterTraces(KAFKA, [tree(1005001, 1), tree(1005007, 5)])).toEqual({
      normal: null,
      enhanced: null,
    });
  });

  it("ignora Point21, 22 y 23 sin aviso", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const extra = [21, 22, 23].map((anchor) =>
      tree(1005000 + anchor, anchor, { name: "Extra", desc: "Texto.", properties: [atk(0.5)] }),
    );
    expect(toCharacterTraces(KAFKA, extra)).toEqual({ normal: null, enhanced: null });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe("formatTraceTotal", () => {
  const bonus = (total: number, isPercent: boolean): TraceBonus => ({
    type: "x",
    label: "x",
    icon: "",
    total,
    isPercent,
  });

  it("formatea porcentajes con espacio duro y sin error de coma flotante", () => {
    expect(formatTraceTotal(bonus(0.04 + 0.04 + 0.06 + 0.06 + 0.08, true))).toBe("+28\u00a0%");
    expect(formatTraceTotal(bonus(0.032, true))).toBe("+3,2\u00a0%");
  });

  it("formatea los valores planos sin porcentaje", () => {
    expect(formatTraceTotal(bonus(9, false))).toBe("+9");
  });
});

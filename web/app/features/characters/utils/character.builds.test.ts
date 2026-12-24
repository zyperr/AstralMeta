import { describe, expect, it } from "vitest";
import type { BuildImpact, CharacterBuilds } from "../interfaces/character.interface";
import example from "./__fixtures__/builds-example.json";
import { toCharacterBuilds } from "./character.builds.adapter";
import {
  basisLine,
  describeImpact,
  formatMainStatValue,
  formatNumber,
  mainStatFor,
  mainStatOptionsDetail,
  mainStatOptionsLabel,
  mainStatShortLabel,
  BUILD_STAT_LABEL,
  pieceFor,
  RELIC_SLOT_LABEL,
  splitPrimaryBuild,
} from "./character.builds";
import type { CharacterBuildsApi } from "../interfaces/character.interface";

const NBSP = "\u00a0";

function builds(): CharacterBuilds {
  const result = toCharacterBuilds(structuredClone(example) as unknown as CharacterBuildsApi);
  if (!result) throw new Error("El ejemplo debería ser válido");
  return result;
}

function impact(extra: Partial<BuildImpact>): BuildImpact {
  return {
    kind: "percent_points",
    stat: "crit_rate",
    percent: 8,
    base: null,
    gained: null,
    applies: true,
    element: null,
    ...extra,
  };
}

describe("formatNumber", () => {
  it("usa coma decimal y hasta dos decimales", () => {
    expect(formatNumber(146.69)).toBe("146,69");
    expect(formatNumber(1222.45)).toBe("1222,45");
    expect(formatNumber(6.9)).toBe("6,9");
    expect(formatNumber(115)).toBe("115");
    expect(formatNumber(1058.4)).toBe("1058,4");
  });
});

describe("describeImpact", () => {
  it("percent_of_base calculado: ganancia y detalle", () => {
    const [atk] = builds().relicSets[0].twoPiece.impacts;
    expect(describeImpact(atk, "quantum", "Seele")).toEqual({
      text: "+146,69 ATQ",
      detail: `12${NBSP}% de 1222,45`,
      status: "applies",
    });
    const [spd] = builds().relicSets[0].fourPiece!.impacts;
    expect(describeImpact(spd, "quantum", "Seele")).toEqual({
      text: "+6,9 VEL",
      detail: `6${NBSP}% de 115`,
      status: "applies",
    });
  });

  it("percent_of_base sin base: solo el porcentaje", () => {
    const sinBase = impact({ kind: "percent_of_base", stat: "atk", percent: 12 });
    expect(describeImpact(sinBase, "quantum", "Seele")).toEqual({
      text: `+12${NBSP}% ATQ`,
      detail: null,
      status: "applies",
    });
  });

  it("percent_points: porcentaje y etiqueta", () => {
    const [crit] = builds().planars[0].twoPiece.impacts;
    expect(describeImpact(crit, "quantum", "Seele")).toEqual({
      text: `+8${NBSP}% Prob. CRIT`,
      detail: null,
      status: "applies",
    });
  });

  it("element_damage que aplica", () => {
    const quantum = impact({ kind: "element_damage", stat: "quantum_dmg", percent: 10, element: "quantum" });
    expect(describeImpact(quantum, "quantum", "Seele")).toEqual({
      text: `+10${NBSP}% daño Cuántico`,
      detail: null,
      status: "applies",
    });
  });

  it("element_damage que no aplica explica el motivo", () => {
    const [fire] = builds().relicSets[1].twoPiece.impacts;
    expect(describeImpact(fire, "quantum", "Seele")).toEqual({
      text: `+10${NBSP}% daño Fuego`,
      detail: "No aplica: Seele es de Cuántico",
      status: "not_applies",
    });
  });

  it("element_damage con applies null es desconocido y sin detalle", () => {
    const fire = impact({ kind: "element_damage", stat: "fire_dmg", percent: 10, element: "fire", applies: null });
    expect(describeImpact(fire, "quantum", "Seele")).toEqual({
      text: `+10${NBSP}% daño Fuego`,
      detail: null,
      status: "unknown",
    });
  });

  it("flat: ganancia plana y etiqueta", () => {
    const [{ options: [hp] }, , , { options: [spd] }] = builds().mainStats;
    expect(describeImpact(hp.impact, "quantum", "Seele")).toEqual({
      text: "+705,6 PV",
      detail: null,
      status: "applies",
    });
    expect(describeImpact(spd.impact, "quantum", "Seele")?.text).toBe("+25,03 VEL");
  });

  it("flat sin etiqueta o sin ganancia devuelve null", () => {
    expect(describeImpact(impact({ kind: "flat", stat: "raro", gained: 10 }), "quantum", "Seele")).toBeNull();
    expect(describeImpact(impact({ kind: "flat", stat: "hp", gained: null }), "quantum", "Seele")).toBeNull();
  });

  it("la principal de la cuerda muestra ganancia y base; la esfera, daño elemental", () => {
    const stats = builds().mainStats;
    expect(describeImpact(stats[5].options[0].impact, "quantum", "Seele")).toEqual({
      text: "+528,1 ATQ",
      detail: `43,2${NBSP}% de 1222,45`,
      status: "applies",
    });
    expect(describeImpact(stats[4].options[0].impact, "quantum", "Seele")).toEqual({
      text: `+38,88${NBSP}% daño Cuántico`,
      detail: null,
      status: "applies",
    });
  });

  it("devuelve null para stats sin etiqueta, unknown o sin porcentaje", () => {
    expect(describeImpact(impact({ stat: "raro" }), "quantum", "Seele")).toBeNull();
    expect(describeImpact(impact({ stat: null }), "quantum", "Seele")).toBeNull();
    expect(describeImpact(impact({ kind: "unknown", stat: null, percent: null, applies: null }), "quantum", "Seele")).toBeNull();
    expect(describeImpact(impact({ percent: null }), "quantum", "Seele")).toBeNull();
    expect(describeImpact(impact({ kind: "element_damage", element: null }), "quantum", "Seele")).toBeNull();
  });
});

describe("basisLine", () => {
  it("indica el cono usado", () => {
    expect(basisLine(builds())).toBe(
      "Calculado sobre las estadísticas base a nivel 80 con En la noche.",
    );
  });

  it("indica que no hay cono de luz", () => {
    expect(basisLine({ ...builds(), basisLightConeName: null })).toBe(
      "Calculado sobre las estadísticas base a nivel 80, sin cono de luz.",
    );
  });

  it("no muestra línea sin estadísticas del personaje", () => {
    expect(basisLine({ ...builds(), hasCharacterStats: false })).toBeNull();
  });
});

describe("splitPrimaryBuild", () => {
  it("toma el primero de cada lista como principal y el resto como alternativas", () => {
    const { primary, alternatives } = splitPrimaryBuild(builds());
    expect(primary.lightCone?.id).toBe(23001);
    expect(primary.relicSet?.id).toBe(102);
    expect(primary.planar?.id).toBe(306);
    expect(alternatives.lightCones.map((cone) => cone.id)).toEqual([21001]);
    expect(alternatives.relicSets.map((set) => set.id)).toEqual([105]);
    expect(alternatives.planars).toEqual([]);
  });

  it("devuelve null en la principal y listas vacías si no hay elementos", () => {
    const vacio = { ...builds(), lightCones: [], relicSets: [], planars: [] };
    expect(splitPrimaryBuild(vacio)).toEqual({
      primary: { lightCone: null, relicSet: null, planar: null },
      alternatives: { lightCones: [], relicSets: [], planars: [] },
    });
  });

  it("con un solo elemento por lista no hay alternativas", () => {
    const uno = { ...builds(), lightCones: builds().lightCones.slice(0, 1) };
    expect(splitPrimaryBuild(uno).alternatives.lightCones).toEqual([]);
  });
});

describe("pieceFor", () => {
  it("encuentra la pieza de la ranura", () => {
    expect(pieceFor(builds().relicSets[0], "FOOT")?.name).toBe("Botas de montar con tachuelas de la pistolera");
    expect(pieceFor(builds().planars[0], "OBJECT")?.name).toBe("Terminador de Salsotto");
  });

  it("devuelve null si el set no tiene esa ranura, no trae piezas o no existe", () => {
    expect(pieceFor(builds().relicSets[0], "NECK")).toBeNull();
    expect(pieceFor(builds().relicSets[1], "HEAD")).toBeNull();
    expect(pieceFor(null, "HEAD")).toBeNull();
  });
});

describe("RELIC_SLOT_LABEL", () => {
  it("etiqueta las seis ranuras en español", () => {
    expect(Object.values(RELIC_SLOT_LABEL)).toEqual([
      "Cabeza",
      "Manos",
      "Torso",
      "Pies",
      "Esfera",
      "Cuerda",
    ]);
  });
});

describe("mainStatShortLabel", () => {
  it("abrevia la RES de efecto y el daño de Exultación como BUILD_STAT_LABEL", () => {
    expect(mainStatShortLabel("StatusResistanceBase")).toBe(BUILD_STAT_LABEL.effect_res);
    expect(mainStatShortLabel("ElationDamageAddedRatioBase")).toBe(BUILD_STAT_LABEL.elation_dmg);
  });

  it("abrevia por tipo", () => {
    expect(mainStatShortLabel("HPDelta")).toBe("PV");
    expect(mainStatShortLabel("HPAddedRatio")).toBe("PV");
    expect(mainStatShortLabel("AttackAddedRatio")).toBe("ATQ");
    expect(mainStatShortLabel("DefenceDelta")).toBe("DEF");
    expect(mainStatShortLabel("SpeedDelta")).toBe("VEL");
    expect(mainStatShortLabel("CriticalChanceBase")).toBe("Prob. CRIT");
    expect(mainStatShortLabel("CriticalDamageBase")).toBe("Daño CRIT");
    expect(mainStatShortLabel("BreakDamageAddedRatioBase")).toBe("Ruptura");
    expect(mainStatShortLabel("SPRatioBase")).toBe("Energía");
    expect(mainStatShortLabel("HealRatioBase")).toBe("Curación");
    expect(mainStatShortLabel("StatusProbabilityBase")).toBe("Acierto");
  });

  it("daño elemental con el nombre del elemento", () => {
    expect(mainStatShortLabel("QuantumAddedRatio")).toBe("Daño Cuántico");
    expect(mainStatShortLabel("FireAddedRatio")).toBe("Daño Fuego");
    expect(mainStatShortLabel("ThunderAddedRatio")).toBe("Daño Rayo");
  });

  it("un tipo desconocido usa el nombre", () => {
    expect(mainStatShortLabel("RaroBase", "Algo raro")).toBe("Algo raro");
    expect(mainStatShortLabel("MarteAddedRatio", "Daño de Marte")).toBe("Daño de Marte");
  });
});

describe("formatMainStatValue", () => {
  it("porcentajes con coma y espacio duro", () => {
    const stats = builds().mainStats;
    expect(formatMainStatValue(stats[2].options[0])).toBe(`32,4${NBSP}%`);
    expect(formatMainStatValue(stats[2].options[1])).toBe(`64,8${NBSP}%`);
    expect(formatMainStatValue(stats[4].options[0])).toBe(`38,88${NBSP}%`);
    expect(formatMainStatValue(stats[5].options[0])).toBe(`43,2${NBSP}%`);
  });

  it("valores planos sin símbolo", () => {
    const stats = builds().mainStats;
    expect(formatMainStatValue(stats[0].options[0])).toBe("705,6");
    expect(formatMainStatValue(stats[3].options[0])).toBe("25,03");
  });
});

describe("mainStatOptionsLabel y mainStatOptionsDetail", () => {
  it("una opción: solo la abreviatura", () => {
    expect(mainStatOptionsLabel(builds().mainStats[0])).toBe("PV");
  });

  it("varias opciones: abreviaturas separadas por barra, en orden", () => {
    expect(mainStatOptionsLabel(builds().mainStats[2])).toBe("Prob. CRIT / Daño CRIT");
  });

  it("detalle con nombres completos y valores unidos por 'o'", () => {
    expect(mainStatOptionsDetail(builds().mainStats[2])).toBe(
      `Prob. CRIT 32,4${NBSP}% o Daño CRIT 64,8${NBSP}%`,
    );
    expect(mainStatOptionsDetail(builds().mainStats[0])).toBe("PV 705,6");
  });
});

describe("mainStatFor", () => {
  it("busca por ranura en las builds o en una lista", () => {
    expect(mainStatFor(builds(), "BODY")?.options.map((option) => option.type)).toEqual([
      "CriticalChanceBase",
      "CriticalDamageBase",
    ]);
    expect(mainStatFor(builds().mainStats, "OBJECT")?.options[0].name).toBe("ATQ");
  });

  it("devuelve null si la ranura no tiene principal", () => {
    expect(mainStatFor({ ...builds(), mainStats: builds().mainStats.slice(0, 2) }, "NECK")).toBeNull();
    expect(mainStatFor([], "HEAD")).toBeNull();
  });
});

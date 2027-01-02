/**
 * Catálogo de reliquias de prueba con la forma de GET /relics, /relics/sets y /relics/affixes. Los valores
 * son los del juego (copiados de la base local): set 108 de caverna, set 101 con dos torsos de 4 estrellas
 * (uno con 7 principales y otro con 1) y el planar 309.
 */

const piece = (id: number, setId: number, type: string, rarity: number, mainAffixId: number, name: string, icon: string) => ({
  id,
  setId,
  name,
  rarity,
  type,
  maxLevel: [0, 0, 6, 9, 12, 15][rarity],
  mainAffixId,
  subAffixId: rarity,
  icon,
});

export const RELICS_API = [
  piece(61081, 108, "HEAD", 5, 51, "Lentes del genio", "icon/relic/108_0.png"),
  piece(61082, 108, "HAND", 5, 52, "Capturador del genio", "icon/relic/108_1.png"),
  piece(61083, 108, "BODY", 5, 53, "Traje del genio", "icon/relic/108_2.png"),
  piece(61084, 108, "FOOT", 5, 54, "Patines del genio", "icon/relic/108_3.png"),
  piece(51081, 108, "HEAD", 4, 41, "Lentes del genio", "icon/relic/108_0.png"),
  piece(51083, 108, "BODY", 4, 43, "Traje del genio", "icon/relic/108_2.png"),
  piece(41083, 108, "BODY", 3, 33, "Traje del genio", "icon/relic/108_2.png"),
  piece(31083, 108, "BODY", 2, 23, "Traje del genio", "icon/relic/108_2.png"),
  piece(61013, 101, "BODY", 5, 53, "Túnica de la nube", "icon/relic/101_2.png"),
  piece(51013, 101, "BODY", 4, 43, "Túnica de la nube", "icon/relic/101_2.png"),
  piece(55001, 101, "BODY", 4, 436, "Túnica de la nube", "icon/relic/101_2.png"),
  piece(63095, 309, "NECK", 5, 55, "Esfera de la arena", "icon/relic/309_0.png"),
  piece(63096, 309, "OBJECT", 5, 56, "Cuerda de la arena", "icon/relic/309_1.png"),
  piece(53095, 309, "NECK", 4, 45, "Esfera de la arena", "icon/relic/309_0.png"),
];

export const SETS_API = {
  data: [
    { id: 101, name: "Transeúnte de la nube pasajera", desc_two: "x", desc_four: "y", icon: "icon/relic/101.png", is_planar: false },
    { id: 108, name: "Genio de las estrellas relucientes", desc_two: "x", desc_four: "y", icon: "icon/relic/108.png", is_planar: false },
    { id: 309, name: "Arena rutilante", desc_two: "x", desc_four: null, icon: "icon/relic/309.png", is_planar: true },
  ],
  meta: { total: 3, page: 1, last_page: 1 },
};

const main = (grupo: number, afijo: number, propiedad: string, nombre: string, esPorcentaje: boolean, base: number, paso: number) => ({
  grupo,
  afijo,
  propiedad,
  nombre,
  esPorcentaje,
  base,
  paso,
});

const sub = (grupo: number, afijo: number, propiedad: string, nombre: string, esPorcentaje: boolean, base: number, paso: number) => ({
  ...main(grupo, afijo, propiedad, nombre, esPorcentaje, base, paso),
  pasosPorMejora: 2,
});

/** Los 12 substats de un grupo, con los valores del de 5 estrellas escalados. */
const subGroup = (grupo: number, scale: number) => [
  sub(grupo, 1, "HPDelta", "PV", false, 33.87 * scale, 4.23376 * scale),
  sub(grupo, 2, "AttackDelta", "ATQ", false, 16.935 * scale, 2.11688 * scale),
  sub(grupo, 3, "DefenceDelta", "DEF", false, 16.935 * scale, 2.11688 * scale),
  sub(grupo, 4, "HPAddedRatio", "PV", true, 0.03456 * scale, 0.00432 * scale),
  sub(grupo, 5, "AttackAddedRatio", "ATQ", true, 0.03456 * scale, 0.00432 * scale),
  sub(grupo, 6, "DefenceAddedRatio", "DEF", true, 0.0432 * scale, 0.0054 * scale),
  sub(grupo, 7, "SpeedDelta", "VEL", false, 2 * scale, 0.3 * scale),
  sub(grupo, 8, "CriticalChance", "Prob. CRIT", true, 0.02592 * scale, 0.00324 * scale),
  sub(grupo, 9, "CriticalDamage", "Daño CRIT", true, 0.05184 * scale, 0.00648 * scale),
  sub(grupo, 10, "StatusProbability", "Acierto de efecto", true, 0.03456 * scale, 0.00432 * scale),
  sub(grupo, 11, "StatusResistance", "RES a efecto", true, 0.03456 * scale, 0.00432 * scale),
  sub(grupo, 12, "BreakDamageAddedRatio", "Efecto de Ruptura", true, 0.05184 * scale, 0.00648 * scale),
];

const bodyGroup = (grupo: number, scale: number) => [
  main(grupo, 1, "HPAddedRatio", "PV", true, 0.06912 * scale, 0.024192 * scale),
  main(grupo, 2, "AttackAddedRatio", "ATQ", true, 0.06912 * scale, 0.024192 * scale),
  main(grupo, 3, "DefenceAddedRatio", "DEF", true, 0.0864 * scale, 0.03024 * scale),
  main(grupo, 4, "CriticalChanceBase", "Prob. CRIT", true, 0.05184 * scale, 0.018144 * scale),
  main(grupo, 5, "CriticalDamageBase", "Daño CRIT", true, 0.10368 * scale, 0.036288 * scale),
  main(grupo, 6, "HealRatioBase", "Bonif. curación realizada", true, 0.055296 * scale, 0.019354 * scale),
  main(grupo, 7, "StatusProbabilityBase", "Acierto de efecto", true, 0.06912 * scale, 0.024192 * scale),
];

export const AFFIXES_API = {
  principales: [
    main(51, 1, "HPDelta", "PV", false, 112.896, 39.5136),
    main(52, 1, "AttackDelta", "ATQ", false, 56.448, 19.7568),
    ...bodyGroup(53, 1),
    main(54, 1, "HPAddedRatio", "PV", true, 0.06912, 0.024192),
    main(54, 2, "AttackAddedRatio", "ATQ", true, 0.06912, 0.024192),
    main(54, 3, "DefenceAddedRatio", "DEF", true, 0.0864, 0.03024),
    main(54, 4, "SpeedDelta", "VEL", false, 4.032, 1.4),
    main(55, 1, "HPAddedRatio", "PV", true, 0.06912, 0.024192),
    main(55, 2, "AttackAddedRatio", "ATQ", true, 0.06912, 0.024192),
    main(55, 4, "QuantumAddedRatio", "Bonif. de DAÑO Cuántico", true, 0.062208, 0.021773),
    main(56, 1, "BreakDamageAddedRatioBase", "Efecto de Ruptura", true, 0.10368, 0.036288),
    main(56, 2, "AttackAddedRatio", "ATQ", true, 0.06912, 0.024192),
    main(41, 1, "HPDelta", "PV", false, 90.3168, 31.61088),
    ...bodyGroup(43, 0.8),
    main(45, 1, "HPAddedRatio", "PV", true, 0.055296, 0.019354),
    main(33, 1, "HPAddedRatio", "PV", true, 0.041472, 0.014515),
    main(33, 4, "CriticalChanceBase", "Prob. CRIT", true, 0.031104, 0.010886),
    main(23, 1, "HPAddedRatio", "PV", true, 0.027648, 0.009677),
    main(436, 1, "HealRatioBase", "Bonif. curación realizada", true, 0.044237, 0.015483),
  ],
  substats: [...subGroup(5, 1), ...subGroup(4, 0.8), ...subGroup(3, 0.6), ...subGroup(2, 0.4)],
};

/** Lo que trae `builds` en GET /characters/:id: Seele con el set 108 en A, el 131 en S (sin piezas acá) y el 309 en S. */
export const BUILDS_API = {
  patch: "3.8",
  light_cones: [{ priority: "S", position: 1, note: null, light_cone: { id: 23001 } }],
  relic_sets: [
    { priority: "A", position: 2, note: null, set: { id: 108, name: "Genio de las estrellas relucientes", is_planar: false } },
    { priority: "S", position: 1, note: null, set: { id: 101, name: "Transeúnte de la nube pasajera", is_planar: false } },
  ],
  planars: [{ priority: "S", position: 1, note: null, set: { id: 309, name: "Arena rutilante", is_planar: true } }],
  main_stats: [
    { slot: "HEAD", options: [{ type: "HPDelta" }] },
    { slot: "HAND", options: [{ type: "AttackDelta" }] },
    { slot: "BODY", options: [{ type: "CriticalChanceBase" }, { type: "CriticalDamageBase" }] },
    { slot: "FOOT", options: [{ type: "SpeedDelta" }, { type: "AttackAddedRatio" }] },
    { slot: "NECK", options: [{ type: "QuantumAddedRatio" }] },
    { slot: "OBJECT", options: [{ type: "EnergyRecoveryBase" }] },
  ],
};

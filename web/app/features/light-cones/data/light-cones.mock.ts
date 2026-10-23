import type { LightCone } from "../interfaces/light-cone.interface";

/**
 * DATOS PROVISIONALES.
 * Todavía no existe un endpoint de conos de luz en el backend, así que esta
 * lista reproduce la maqueta de la página. Los valores de S2 a S5 se estiman
 * con una curva lineal a partir de S1: hay que reemplazarlos por los reales
 * cuando el backend los sirva (ver light-cone.service.ts).
 */

/** Valores S1 a S5 con la curva lineal habitual (S5 = S1 × 5/3). */
const ramp = (base: number, unit = "%") =>
  [0, 1, 2, 3, 4].map((i) => `${(base * (1 + i / 6)).toFixed(1)}${unit}`);

/** Valor que no cambia con la superposición. */
const flat = (value: number, unit = "%") =>
  Array.from({ length: 5 }, () => `${value.toFixed(1)}${unit}`);

export const LIGHT_CONES_MOCK: LightCone[] = [
  {
    id: "a-lo-largo-de-la-orilla",
    name: "A lo largo de la orilla tranquila",
    rarity: 5,
    path: "nihility",
    source: "exclusive",
    signatureOf: "Acheron",
    stats: { hp: 1058, atk: 635, def: 396 },
    passive: {
      name: "Precipicio",
      template:
        "Aumenta el Daño CRIT del portador en {0}. Al golpear a un enemigo, le inflige el estado Burbuja Espejismo durante 1 turno. El portador inflige un {1} más de daño a objetivos afectados, y el daño de su Habilidad definitiva aumenta un {1} adicional.",
      values: [ramp(36), ramp(24)],
      keywords: ["Burbuja Espejismo"],
    },
    bonuses: ["crit_dmg"],
    carriers: [
      { name: "Acheron", note: "Mejor opción", bis: true },
      { name: "Black Swan", note: "DPS secundario" },
      { name: "Welt", note: "Sub-DPS" },
    ],
    pickRate: 98.4,
  },
  {
    id: "donde-reposan-los-suenos",
    name: "Donde reposan los sueños",
    rarity: 5,
    path: "destruction",
    source: "exclusive",
    signatureOf: "Firefly",
    stats: { hp: 1164, atk: 529, def: 463 },
    passive: {
      name: "Metamorfosis",
      template:
        "Aumenta el Efecto de Ruptura en {0}. Al infligir Daño de Ruptura, el objetivo entra en estado de Desesperación: recibe {1} más de daño de ruptura y su VEL disminuye un {2} durante 2 turnos.",
      values: [ramp(60), ramp(24), ramp(20)],
      keywords: ["Desesperación"],
    },
    bonuses: ["break"],
    carriers: [
      { name: "Firefly", note: "Mejor opción", bis: true },
      { name: "Trailblazer", note: "Ruptura de nicho" },
      { name: "Boothill", note: "De otra vía" },
    ],
    pickRate: 94.2,
  },
  {
    id: "llegue-tarde",
    name: "Llegué tarde",
    rarity: 5,
    path: "hunt",
    source: "exclusive",
    signatureOf: "Feixiao",
    stats: { hp: 952, atk: 635, def: 396 },
    passive: {
      name: "Triunfo aliado",
      template:
        "Aumenta la Prob. CRIT en {0}. Al ejecutar ataques adicionales, el portador ignora un {1} de la DEF del enemigo e incrementa el daño de su Definitiva en un {2} durante 2 turnos.",
      values: [ramp(15), ramp(27), ramp(36)],
      keywords: ["ataques adicionales"],
    },
    bonuses: ["crit_rate"],
    carriers: [
      { name: "Feixiao", note: "Mejor opción", bis: true },
      { name: "Topaz", note: "Alternativa sólida" },
      { name: "Dr. Ratio", note: "Viable" },
    ],
    pickRate: 91.0,
  },
  {
    id: "bautismo-de-puro-pensamiento",
    name: "Bautismo de puro pensamiento",
    rarity: 5,
    path: "hunt",
    source: "exclusive",
    signatureOf: "Dr. Ratio",
    stats: { hp: 952, atk: 582, def: 529 },
    passive: {
      name: "Silogismo",
      template:
        "Aumenta el Daño CRIT en {0}. Por cada estado negativo en el enemigo (máx. 3), el Daño CRIT aumenta un {1} adicional y, tras usar la Definitiva, ignora {2} de DEF durante 2 turnos.",
      values: [ramp(20), ramp(8), ramp(24)],
    },
    bonuses: ["crit_dmg"],
    carriers: [
      { name: "Dr. Ratio", note: "Mejor opción", bis: true },
      { name: "Seele", note: "Mejora de estadísticas" },
      { name: "Dan Heng", note: "Sólido" },
    ],
    pickRate: 86.5,
  },
  {
    id: "el-pasado-nunca-muere",
    name: "El pasado nunca muere",
    rarity: 5,
    path: "harmony",
    source: "shop",
    stats: { hp: 1058, atk: 529, def: 463 },
    passive: {
      name: "Cadencia fértil",
      template:
        "Incrementa la Recuperación de Energía en {0}. Al utilizar la habilidad definitiva sobre un aliado, recupera 1 punto de habilidad y el próximo aliado en actuar inflige un {1} más de daño.",
      values: [ramp(12), ramp(30)],
    },
    bonuses: ["err"],
    carriers: [
      { name: "Bronya", note: "Mejor opción F2P", bis: true },
      { name: "Sparkle", note: "Reemplazo a S5" },
      { name: "Tingyun", note: "Universal" },
    ],
    pickRate: 79.4,
  },
  {
    id: "buenas-noches-y-que-duermas-bien",
    name: "Buenas noches y que duermas bien",
    rarity: 4,
    path: "nihility",
    source: "gacha",
    stats: { hp: 952, atk: 476, def: 330 },
    passive: {
      name: "Esfuerzo laborioso",
      template:
        "Por cada estado negativo que tenga el objetivo enemigo (hasta un máx. de 3), el daño que inflige el portador aumenta en {0} (hasta {1} en total). Este efecto también se aplica al Daño con el Tiempo (DoT).",
      values: [ramp(12), ramp(36)],
    },
    bonuses: ["dmg"],
    carriers: [
      { name: "Acheron", note: "Reemplazo a S5" },
      { name: "Kafka", note: "Excelente" },
      { name: "Sampo", note: "Opción F2P" },
    ],
    pickRate: 74.1,
  },
  {
    id: "la-memoria-hacia-el-manana",
    name: "La memoria hacia el mañana",
    rarity: 4,
    path: "harmony",
    source: "event",
    stats: { hp: 846, atk: 423, def: 396 },
    passive: {
      name: "Cronoeco",
      template:
        "Aumenta el Efecto de Ruptura en {0}. Al atacar, regenera {1} pts. de energía adicionales. Este efecto solo puede activarse una vez por turno.",
      values: [ramp(28), flat(4, "")],
    },
    bonuses: ["break"],
    carriers: [
      { name: "Trailblazer", note: "Mejor opción a S5", bis: true },
      { name: "Ruan Mei", note: "Mejor F2P" },
      { name: "Asta", note: "Ciclo de energía" },
    ],
    pickRate: 68.3,
  },
  {
    id: "concierto-para-dos",
    name: "Concierto para dos",
    rarity: 4,
    path: "preservation",
    source: "gacha",
    stats: { hp: 952, atk: 370, def: 463 },
    passive: {
      name: "Sinfonía protectora",
      template:
        "Aumenta la DEF del portador en {0}. Por cada aliado protegido por un escudo en el campo de batalla, el daño infligido por el portador aumenta un {1} (hasta un máx. de {2}).",
      values: [ramp(16), ramp(4), ramp(16)],
    },
    bonuses: ["dmg"],
    carriers: [
      { name: "Aventurine", note: "Mejor opción 4★", bis: true },
      { name: "Gepard", note: "DEF sólida" },
      { name: "March 7th", note: "Opción de la vía" },
    ],
    pickRate: 54.0,
  },
  {
    id: "mundo-terrenal-de-juegos",
    name: "Mundo terrenal de juegos",
    rarity: 5,
    path: "harmony",
    source: "exclusive",
    signatureOf: "Sparkle",
    stats: { hp: 1164, atk: 529, def: 463 },
    passive: {
      name: "Máscara lúdica",
      template:
        "Aumenta el Daño CRIT en {0}. Al inicio de la batalla otorga Máscara. Con Máscara activa, la Prob. CRIT de los aliados sube un {1} y el Daño CRIT un {2}.",
      values: [ramp(32), ramp(10), ramp(28)],
      keywords: ["Máscara"],
    },
    bonuses: ["crit_dmg", "crit_rate"],
    carriers: [
      { name: "Sparkle", note: "Mejor opción", bis: true },
      { name: "Bronya", note: "Sinergia top" },
      { name: "Ruan Mei", note: "Universal" },
    ],
    pickRate: 88.7,
  },
];

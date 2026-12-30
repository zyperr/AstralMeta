import type { PersonajeVistaApi, ReliquiaVistaApi } from "../../interfaces/player-character.interface";

/** Cuerpos de la API con la forma del contrato (T4 y T5). Sin datos personales: UID y apodo inventados. */

export const UID = "612345678";
export const CODE = "AM-7K4P2X";

export const accountApi = (over: Record<string, unknown> = {}) => ({
  uid: UID,
  apodo: "Nadia",
  nivel: 62,
  verificadaEn: "2026-12-30T14:00:00.000Z",
  sincronizadaEn: "2026-12-30T14:05:00.000Z",
  proximaEn: "2026-12-30T14:06:00.000Z",
  ...over,
});

export const pendingApi = (over: Record<string, unknown> = {}) => ({
  uid: UID,
  codigo: CODE,
  venceEn: "2026-12-31T14:00:00.000Z",
  ...over,
});

const stat = (over: Record<string, unknown> = {}) => ({
  afijoId: 1,
  sinDatos: false,
  propiedad: "CriticalChanceBase",
  nombre: "Probabilidad de golpe crítico",
  valor: 0.06156,
  esPorcentaje: true,
  ...over,
});

export const relicApi = (over: Partial<ReliquiaVistaApi> = {}): ReliquiaVistaApi => ({
  ranura: "BODY",
  id: 61061,
  sinDatos: false,
  nombre: "Camisa de cazador",
  rareza: 5,
  icono: "icon/relic/108_2.png",
  nivel: 15,
  set: { id: 108, nombre: "Cazador de hielo", icono: "icon/relic/108.png", esPlanar: false },
  principal: stat({ propiedad: "CriticalDamageBase", nombre: "Daño CRIT", valor: 0.5184 }) as ReliquiaVistaApi["principal"],
  substats: [
    { ...stat(), cantidad: 2, mejoras: 1 },
    { ...stat({ afijoId: 2, propiedad: "SpeedDelta", nombre: "VEL", valor: 4.6, esPorcentaje: false }), cantidad: 1, mejoras: 0 },
  ] as ReliquiaVistaApi["substats"],
  ...over,
});

export const characterApi = (over: Partial<PersonajeVistaApi> = {}): PersonajeVistaApi => ({
  characterId: 1102,
  varianteId: 1102,
  origen: "enka",
  creadoEn: "2026-12-30T14:05:00.000Z",
  actualizadoEn: "2026-12-30T14:05:00.000Z",
  sinDatos: false,
  nombre: "Seele",
  rareza: 5,
  via: "Rogue",
  elemento: "Quantum",
  imagen: {
    icono: "icon/character/1102.png",
    vista: "image/character_preview/1102.png",
    retrato: "image/character_portrait/1102.png",
  },
  nivel: 80,
  ascension: 6,
  eidolon: 1,
  mejoradoId: null,
  trazas: [
    { pointId: 1102001, nivel: 6 },
    { pointId: 1102101, nivel: 1 },
  ],
  conoDeLuz: {
    id: 23001,
    sinDatos: false,
    nombre: "En la noche",
    rareza: 5,
    via: "Rogue",
    imagen: { icono: "icon/light_cone/23001.png", vista: "image/light_cone_preview/23001.png", retrato: "image/light_cone_portrait/23001.png" },
    nivel: 80,
    ascension: 6,
    superposicion: 1,
  },
  reliquias: [relicApi()],
  ...over,
});

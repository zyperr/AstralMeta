import type { EnkaCharacter } from '../enka/enka.types.js';
import {
  claveAfijo,
  type CatalogoAfijo,
  type CatalogoDatos,
  type IdsCatalogo,
} from './catalogo-juego.js';
import {
  RELIC_SLOTS,
  type PlayerCharacterTrace,
  type PlayerDataSource,
  type PlayerRelicSubAffix,
  type RelicSlot,
} from './player-characters.constants.js';
import type { PersonajeGuardado } from './player-characters.repo.js';

/** Lo que hace falta de un personaje para mostrarlo; lo cumplen los guardados y los de Enka. */
export interface PersonajeParaVista {
  character_id: number;
  variant_id: number;
  source: PlayerDataSource;
  created_at: Date | null;
  updated_at: Date | null;
  level: number;
  promotion: number;
  eidolon: number;
  enhanced_id: number | null;
  traces: PlayerCharacterTrace[];
  light_cone_id: number | null;
  light_cone_level: number | null;
  light_cone_promotion: number | null;
  light_cone_superimposition: number | null;
  relics: {
    slot: RelicSlot;
    relic_id: number;
    level: number;
    main_affix_id: number;
    sub_affixes: PlayerRelicSubAffix[];
  }[];
}

export const desdeEnka = (c: EnkaCharacter): PersonajeParaVista => ({
  ...c,
  source: 'enka',
  created_at: null,
  updated_at: null,
});

export const desdeGuardado = (p: PersonajeGuardado): PersonajeParaVista => p;

export interface Imagenes {
  icono: string;
  vista: string;
  retrato: string;
}

/** Stat ya calculado. `valor` es el número crudo; el formato (%, decimales) lo pone la web. */
export interface StatVista {
  afijoId: number;
  sinDatos: boolean;
  propiedad: string | null;
  nombre: string | null;
  valor: number | null;
  esPorcentaje: boolean | null;
}

export interface SubstatVista extends StatVista {
  cantidad: number;
  mejoras: number;
}

export interface ReliquiaVista {
  ranura: RelicSlot;
  id: number;
  sinDatos: boolean;
  nombre: string | null;
  rareza: number | null;
  icono: string | null;
  nivel: number;
  set: { id: number; nombre: string; icono: string; esPlanar: boolean } | null;
  principal: StatVista;
  substats: SubstatVista[];
}

export interface PersonajeVista {
  characterId: number;
  varianteId: number;
  origen: PlayerDataSource;
  creadoEn: string | null;
  actualizadoEn: string | null;
  sinDatos: boolean;
  nombre: string | null;
  rareza: number | null;
  via: string | null;
  elemento: string | null;
  imagen: Imagenes | null;
  nivel: number;
  ascension: number;
  eidolon: number;
  mejoradoId: number | null;
  trazas: { pointId: number; nivel: number }[];
  conoDeLuz: {
    id: number;
    sinDatos: boolean;
    nombre: string | null;
    rareza: number | null;
    via: string | null;
    imagen: Imagenes | null;
    nivel: number;
    ascension: number;
    superposicion: number;
  } | null;
  reliquias: ReliquiaVista[];
}

export const idsDe = (personajes: PersonajeParaVista[]): IdsCatalogo => ({
  personajes: personajes.map((p) => p.character_id),
  conos: personajes.flatMap((p) =>
    p.light_cone_id === null ? [] : [p.light_cone_id],
  ),
  reliquias: personajes.flatMap((p) => p.relics.map((r) => r.relic_id)),
});

const iso = (fecha: Date | null) => (fecha ? fecha.toISOString() : null);

/** Valores fijos del catálogo; sin dato, `null` (nunca se inventa un número, R18). */
function stat(
  afijoId: number,
  afijo: CatalogoAfijo | undefined,
  calcular: (a: CatalogoAfijo) => number,
): StatVista {
  if (!afijo) {
    return {
      afijoId,
      sinDatos: true,
      propiedad: null,
      nombre: null,
      valor: null,
      esPorcentaje: null,
    };
  }
  return {
    afijoId,
    sinDatos: false,
    propiedad: afijo.property,
    nombre: afijo.name,
    valor: calcular(afijo),
    esPorcentaje: afijo.is_percent,
  };
}

function reliquiaVista(
  r: PersonajeParaVista['relics'][number],
  catalogo: CatalogoDatos,
): ReliquiaVista {
  const pieza = catalogo.reliquias.get(r.relic_id);
  const set = pieza ? catalogo.sets.get(pieza.setId) : undefined;
  const grupoPrincipal = pieza?.mainAffixId ?? null;
  const grupoSub = pieza?.subAffixId ?? null;
  const principal =
    grupoPrincipal === null
      ? undefined
      : catalogo.principales.get(claveAfijo(grupoPrincipal, r.main_affix_id));

  return {
    ranura: r.slot,
    id: r.relic_id,
    sinDatos: !pieza,
    nombre: pieza?.name ?? null,
    rareza: pieza?.rarity ?? null,
    icono: pieza?.icon ?? null,
    nivel: r.level,
    set: set
      ? {
          id: set.id,
          nombre: set.name,
          icono: set.icon,
          esPlanar: set.is_planar,
        }
      : null,
    // Valor principal = base + paso × nivel.
    principal: stat(
      r.main_affix_id,
      principal,
      (a) => a.base + a.step * r.level,
    ),
    substats: r.sub_affixes.map((s) => ({
      ...stat(
        s.affix_id,
        grupoSub === null
          ? undefined
          : catalogo.substats.get(claveAfijo(grupoSub, s.affix_id)),
        // Substat = base × cantidad + paso × mejoras.
        (a) => a.base * s.count + a.step * s.steps,
      ),
      cantidad: s.count,
      mejoras: s.steps,
    })),
  };
}

/**
 * Personaje listo para mostrar. En el Trazacaminos, el `variant_id` par es el
 * femenino y usa las imágenes `alt_*` (R19); los datos son los de su vía.
 */
export function vistaPersonaje(
  p: PersonajeParaVista,
  catalogo: CatalogoDatos,
): PersonajeVista {
  const base = catalogo.personajes.get(p.character_id);
  const alterno = p.variant_id % 2 === 0;
  const imagen: Imagenes | null = base
    ? {
        icono: (alterno && base.alt_icon) || base.icon,
        vista: (alterno && base.alt_preview) || base.preview,
        retrato: (alterno && base.alt_portrait) || base.portrait,
      }
    : null;

  const conoBase =
    p.light_cone_id === null ? undefined : catalogo.conos.get(p.light_cone_id);
  const relics = [...p.relics].sort(
    (a, b) => RELIC_SLOTS.indexOf(a.slot) - RELIC_SLOTS.indexOf(b.slot),
  );

  return {
    characterId: p.character_id,
    varianteId: p.variant_id,
    origen: p.source,
    creadoEn: iso(p.created_at),
    actualizadoEn: iso(p.updated_at),
    sinDatos: !base,
    nombre: base?.name ?? null,
    rareza: base?.rarity ?? null,
    via: base?.path ?? null,
    elemento: base?.element ?? null,
    imagen,
    nivel: p.level,
    ascension: p.promotion,
    eidolon: p.eidolon,
    mejoradoId: p.enhanced_id,
    trazas: p.traces.map((t) => ({ pointId: t.point_id, nivel: t.level })),
    conoDeLuz:
      p.light_cone_id === null
        ? null
        : {
            id: p.light_cone_id,
            sinDatos: !conoBase,
            nombre: conoBase?.name ?? null,
            rareza: conoBase?.rarity ?? null,
            via: conoBase?.path ?? null,
            imagen: conoBase
              ? {
                  icono: conoBase.icon,
                  vista: conoBase.preview,
                  retrato: conoBase.portrait,
                }
              : null,
            nivel: p.light_cone_level!,
            ascension: p.light_cone_promotion!,
            superposicion: p.light_cone_superimposition!,
          },
    reliquias: relics.map((r) => reliquiaVista(r, catalogo)),
  };
}

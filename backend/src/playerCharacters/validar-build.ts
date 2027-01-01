import { TRAILBLAZER_NAME_MARKER } from '../characters/utils/trailblazer.js';
import type { EnkaCharacter } from '../enka/enka.types.js';
import { stripBaseSuffix } from '../relics/utils/relic-sub-affixes.js';
import {
  claveAfijo,
  type CatalogoDatos,
  type CatalogoNodo,
  type IdsCatalogo,
} from './catalogo-juego.js';
import { RELIC_SLOTS, type RelicSlot } from './player-characters.constants.js';

/** Cuerpo del `PUT /player-characters/:characterId`. Solo `nivel` es obligatorio (R28). */
export interface CuerpoBuild {
  nivel: number;
  /** `null` cuenta como ausente. */
  ascension?: number | null;
  eidolon?: number | null;
  mejoradoId?: number | null;
  varianteId?: number;
  trazas?: { pointId: number; nivel: number }[];
  conoDeLuz?: CuerpoCono | null;
  reliquias?: CuerpoReliquia[];
  /** Control de versión del guardado; `validarBuild` no lo mira (lo compara `guardar`). */
  versionEsperada?: string | null;
}

export interface CuerpoCono {
  id: number;
  nivel: number;
  ascension?: number | null;
  superposicion?: number;
}

export interface CuerpoReliquia {
  ranura: RelicSlot;
  id: number;
  nivel: number;
  /** `afijoId` del stat principal. */
  principal: number;
  substats?: { afijoId: number; cantidad: number; mejoras: number }[];
}

/** Un problema del cuerpo. `campo` usa la ranura y el id, no la posición en la lista. */
export interface ErrorCampo {
  campo: string;
  mensaje: string;
}

export type ResultadoBuild =
  | { tipo: 'ok'; personaje: EnkaCharacter }
  | { tipo: 'personaje_desconocido' }
  | { tipo: 'invalida'; errores: ErrorCampo[] };

const NIVEL_MAXIMO = 80;
const ASCENSION_MAXIMA = 6;
/** Una pieza muestra hasta 4 substats. */
const SUBSTATS_MAXIMOS = 4;

/** Rango de niveles de cada ascensión: A0 1-20, A1 20-30 … A6 70-80. Vale también para el cono. */
export const rangoAscension = (ascension: number): [number, number] => [
  ascension === 0 ? 1 : 10 * (ascension + 1),
  10 * ascension + 20,
];

/** La menor ascensión que admite ese nivel. */
export const ascensionMinima = (nivel: number): number =>
  nivel <= 20 ? 0 : Math.ceil((nivel - 20) / 10);

const esEntero = (valor: unknown, min: number, max: number): boolean =>
  typeof valor === 'number' &&
  Number.isInteger(valor) &&
  valor >= min &&
  valor <= max;

/** Ids del catálogo que hay que leer para validar este cuerpo. */
export function idsParaValidar(
  characterId: number,
  cuerpo: CuerpoBuild,
): IdsCatalogo {
  return {
    personajes: [characterId],
    conos: cuerpo.conoDeLuz ? [cuerpo.conoDeLuz.id] : [],
    reliquias: (cuerpo.reliquias ?? []).map((r) => r.id),
    arboles: [characterId],
  };
}

/** Los nodos de la versión base llevan `<id>` + 3 dígitos; los mejorados, `1<id>` + 3 dígitos. */
function esMejorado(characterId: number, nodoId: number): boolean {
  const id = String(characterId);
  const nodo = String(nodoId);
  return nodo.length === id.length + 4 && nodo.startsWith(`1${id}`);
}

/** Nivel y ascensión del cono o del personaje; devuelve la ascensión resultante. */
function validarNivelYAscension(
  nivel: number,
  ascension: number | null | undefined,
  campoNivel: string,
  campoAscension: string,
  errores: ErrorCampo[],
): number {
  if (!esEntero(nivel, 1, NIVEL_MAXIMO)) {
    errores.push({
      campo: campoNivel,
      mensaje: `El nivel tiene que estar entre 1 y ${NIVEL_MAXIMO}.`,
    });
    return ascension ?? 0;
  }
  if (ascension === undefined || ascension === null) {
    return ascensionMinima(nivel);
  }
  if (!esEntero(ascension, 0, ASCENSION_MAXIMA)) {
    errores.push({
      campo: campoAscension,
      mensaje: `La ascensión tiene que estar entre 0 y ${ASCENSION_MAXIMA}.`,
    });
    return ascension;
  }
  const [min, max] = rangoAscension(ascension);
  if (nivel < min || nivel > max) {
    errores.push({
      campo: campoAscension,
      mensaje: `Con la ascensión ${ascension} el nivel va de ${min} a ${max}, y elegiste el ${nivel}.`,
    });
  }
  return ascension;
}

function validarTrazas(
  characterId: number,
  nodos: CatalogoNodo[],
  mejorado: boolean,
  pedidas: { pointId: number; nivel: number }[],
  nivel: number,
  ascension: number,
  errores: ErrorCampo[],
): { point_id: number; level: number }[] {
  const versiones = nodos.filter(
    (n) => esMejorado(characterId, n.id) === mejorado,
  );
  const porId = new Map(versiones.map((n) => [n.id, n]));
  const aceptadas = new Map<number, number>();

  for (const { pointId, nivel: nivelTraza } of pedidas) {
    const campo = `trazas.${pointId}`;
    const nodo = porId.get(pointId);
    if (!nodo) {
      errores.push({
        campo,
        mensaje: `La traza ${pointId} no pertenece a este personaje${mejorado ? ' en su versión mejorada' : ''}.`,
      });
      continue;
    }
    if (aceptadas.has(pointId)) {
      errores.push({ campo, mensaje: `La traza ${pointId} está repetida.` });
      continue;
    }
    if (!esEntero(nivelTraza, 1, nodo.max_level)) {
      errores.push({
        campo,
        mensaje: `La traza ${pointId} va del nivel 1 al ${nodo.max_level}.`,
      });
      continue;
    }
    const requisito = nodo.levels[nivelTraza - 1];
    if (requisito && requisito.level > nivel) {
      errores.push({
        campo,
        mensaje: `El nivel ${nivelTraza} de la traza ${pointId} pide el nivel ${requisito.level} del personaje.`,
      });
      continue;
    }
    if (requisito && requisito.promotion > ascension) {
      errores.push({
        campo,
        mensaje: `El nivel ${nivelTraza} de la traza ${pointId} pide la ascensión ${requisito.promotion}.`,
      });
      continue;
    }
    aceptadas.set(pointId, nivelTraza);
  }

  // Las iniciales no piden nada ni tienen previas; si no llegan, quedan en nivel 1 como las manda Enka.
  for (const nodo of versiones) {
    const pide = nodo.levels[0];
    const inicial =
      nodo.pre_points.length === 0 && !pide?.level && !pide?.promotion;
    if (inicial && !aceptadas.has(nodo.id)) aceptadas.set(nodo.id, 1);
  }

  for (const [pointId] of aceptadas) {
    const previa = porId
      .get(pointId)!
      .pre_points.find((p) => !aceptadas.has(p));
    if (previa !== undefined) {
      errores.push({
        campo: `trazas.${pointId}`,
        mensaje: `La traza ${pointId} necesita antes la traza ${previa}.`,
      });
    }
  }

  return [...aceptadas]
    .map(([point_id, level]) => ({ point_id, level }))
    .sort((a, b) => a.point_id - b.point_id);
}

function validarReliquia(
  r: CuerpoReliquia,
  catalogo: CatalogoDatos,
  errores: ErrorCampo[],
): EnkaCharacter['relics'][number] {
  const campo = `reliquias.${r.ranura}`;
  const pieza = catalogo.reliquias.get(r.id);
  const substats = r.substats ?? [];
  const resultado = {
    slot: r.ranura,
    relic_id: r.id,
    level: r.nivel,
    main_affix_id: r.principal,
    sub_affixes: substats.map((s) => ({
      affix_id: s.afijoId,
      count: s.cantidad,
      steps: s.mejoras,
    })),
  };
  if (!pieza) {
    errores.push({
      campo: `${campo}.id`,
      mensaje: `La pieza ${r.id} todavía no está en el catálogo, así que no se puede validar.`,
    });
    return resultado;
  }

  if (pieza.type !== r.ranura) {
    errores.push({
      campo: `${campo}.id`,
      mensaje: `La pieza ${r.id} es de la ranura ${pieza.type}, no de ${r.ranura}.`,
    });
  }
  if (!esEntero(r.nivel, 0, pieza.maxLevel)) {
    errores.push({
      campo: `${campo}.nivel`,
      mensaje: `Una pieza de ${pieza.rarity} estrellas va del nivel 0 al ${pieza.maxLevel}.`,
    });
  }

  const principal =
    pieza.mainAffixId === null
      ? undefined
      : catalogo.principales.get(claveAfijo(pieza.mainAffixId, r.principal));
  if (!principal) {
    errores.push({
      campo: `${campo}.principal`,
      mensaje: `El stat principal ${r.principal} no es uno de los posibles para la pieza ${r.id}.`,
    });
  }

  // El catálogo guarda `CriticalChanceBase` en el principal y `CriticalChance` en el substat.
  const propiedadPrincipal = principal && stripBaseSuffix(principal.property);
  const vistos = new Set<number>();
  for (const s of substats) {
    const campoSub = `${campo}.substats.${s.afijoId}`;
    const afijo =
      pieza.subAffixId === null
        ? undefined
        : catalogo.substats.get(claveAfijo(pieza.subAffixId, s.afijoId));
    if (!afijo) {
      errores.push({
        campo: campoSub,
        mensaje: `El substat ${s.afijoId} no es uno de los posibles para la pieza ${r.id}.`,
      });
      continue;
    }
    if (vistos.has(s.afijoId)) {
      errores.push({
        campo: campoSub,
        mensaje: `El substat ${s.afijoId} está repetido.`,
      });
      continue;
    }
    vistos.add(s.afijoId);
    if (afijo.property === propiedadPrincipal) {
      errores.push({
        campo: campoSub,
        mensaje: `El substat ${s.afijoId} repite el stat principal.`,
      });
    }
    if (!esEntero(s.cantidad, 1, Number.MAX_SAFE_INTEGER)) {
      errores.push({
        campo: campoSub,
        mensaje: `La cantidad del substat ${s.afijoId} tiene que ser 1 o más.`,
      });
    } else if (!esEntero(s.mejoras, 0, afijo.step_num * s.cantidad)) {
      errores.push({
        campo: campoSub,
        mensaje: `Las mejoras del substat ${s.afijoId} van de 0 a ${afijo.step_num * s.cantidad} (${afijo.step_num} por cada aparición).`,
      });
    }
  }

  // Mejoras: apariciones iniciales (rareza - 1) más una cada 3 niveles. Hasta 4 substats y el
  // resto de las apariciones son mejoras de los que ya están.
  if (esEntero(r.nivel, 0, pieza.maxLevel)) {
    const total = pieza.rarity - 1 + Math.floor(r.nivel / 3);
    const maximoSubstats = Math.min(SUBSTATS_MAXIMOS, total);
    if (substats.length > maximoSubstats) {
      errores.push({
        campo: `${campo}.substats`,
        mensaje: `Una pieza de ${pieza.rarity} estrellas en nivel ${r.nivel} tiene como mucho ${maximoSubstats} substats y cargaste ${substats.length}.`,
      });
    } else {
      const mejoras = substats.reduce(
        (suma, s) => suma + Math.max(0, s.cantidad - 1),
        0,
      );
      if (mejoras > total - maximoSubstats) {
        errores.push({
          campo: `${campo}.substats`,
          mensaje: `Una pieza de ${pieza.rarity} estrellas en nivel ${r.nivel} tiene como mucho ${total - maximoSubstats} mejoras y cargaste ${mejoras}.`,
        });
      }
    }
  }
  return resultado;
}

/**
 * Reglas de R28-R30. Función pura: no toca la base ni Nest. Devuelve todos los
 * problemas juntos y, si no hay ninguno, el personaje listo para guardar.
 */
export function validarBuild(
  characterId: number,
  cuerpo: CuerpoBuild,
  catalogo: CatalogoDatos,
): ResultadoBuild {
  const base = catalogo.personajes.get(characterId);
  if (!base) return { tipo: 'personaje_desconocido' };

  const errores: ErrorCampo[] = [];
  const nodos = catalogo.arboles.get(characterId) ?? [];

  const esTrazacaminos =
    base.alt_icon !== null || base.name.includes(TRAILBLAZER_NAME_MARKER);
  const variante = cuerpo.varianteId ?? characterId;
  if (
    variante !== characterId &&
    !(esTrazacaminos && variante === characterId + 1)
  ) {
    errores.push({
      campo: 'varianteId',
      mensaje: esTrazacaminos
        ? `La variante tiene que ser ${characterId} o ${characterId + 1}.`
        : `La variante tiene que ser ${characterId}.`,
    });
  }

  const ascension = validarNivelYAscension(
    cuerpo.nivel,
    cuerpo.ascension,
    'nivel',
    'ascension',
    errores,
  );

  const eidolon = cuerpo.eidolon ?? 0;
  if (!esEntero(eidolon, 0, 6)) {
    errores.push({
      campo: 'eidolon',
      mensaje: 'El Eidolón va de 0 a 6.',
    });
  }

  const mejorado = cuerpo.mejoradoId ?? null;
  if (
    mejorado !== null &&
    !(mejorado === 1 && nodos.some((n) => esMejorado(characterId, n.id)))
  ) {
    errores.push({
      campo: 'mejoradoId',
      mensaje:
        mejorado === 1
          ? 'Este personaje no tiene versión mejorada.'
          : 'La versión mejorada solo puede ser 1.',
    });
  }

  const trazas = validarTrazas(
    characterId,
    nodos,
    mejorado !== null,
    cuerpo.trazas ?? [],
    cuerpo.nivel,
    ascension,
    errores,
  );

  let cono = {
    light_cone_id: null as number | null,
    light_cone_level: null as number | null,
    light_cone_promotion: null as number | null,
    light_cone_superimposition: null as number | null,
  };
  if (cuerpo.conoDeLuz) {
    const c = cuerpo.conoDeLuz;
    const catalogoCono = catalogo.conos.get(c.id);
    if (!catalogoCono) {
      errores.push({
        campo: 'conoDeLuz.id',
        mensaje: `El cono de luz ${c.id} todavía no está en el catálogo, así que no se puede validar.`,
      });
    } else if (catalogoCono.path !== base.path) {
      errores.push({
        campo: 'conoDeLuz.id',
        mensaje: `El cono de luz ${c.id} es de otra vía que este personaje.`,
      });
    }
    const ascensionCono = validarNivelYAscension(
      c.nivel,
      c.ascension,
      'conoDeLuz.nivel',
      'conoDeLuz.ascension',
      errores,
    );
    const superposicion = c.superposicion ?? 1;
    if (!esEntero(superposicion, 1, 5)) {
      errores.push({
        campo: 'conoDeLuz.superposicion',
        mensaje: 'La superposición va de 1 a 5.',
      });
    }
    cono = {
      light_cone_id: c.id,
      light_cone_level: c.nivel,
      light_cone_promotion: ascensionCono,
      light_cone_superimposition: superposicion,
    };
  }

  const reliquias: EnkaCharacter['relics'] = [];
  const ranuras = new Set<RelicSlot>();
  for (const r of cuerpo.reliquias ?? []) {
    if (ranuras.has(r.ranura)) {
      errores.push({
        campo: `reliquias.${r.ranura}`,
        mensaje: `La ranura ${r.ranura} está repetida: va una pieza por ranura.`,
      });
      continue;
    }
    ranuras.add(r.ranura);
    reliquias.push(validarReliquia(r, catalogo, errores));
  }
  reliquias.sort(
    (a, b) => RELIC_SLOTS.indexOf(a.slot) - RELIC_SLOTS.indexOf(b.slot),
  );

  if (errores.length > 0) return { tipo: 'invalida', errores };
  return {
    tipo: 'ok',
    personaje: {
      character_id: characterId,
      variant_id: variante,
      level: cuerpo.nivel,
      promotion: ascension,
      eidolon,
      enhanced_id: mejorado,
      traces: trazas,
      ...cono,
      relics: reliquias,
    },
  };
}

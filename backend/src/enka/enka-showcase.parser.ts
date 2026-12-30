import type { RelicSlot } from '../playerCharacters/player-characters.constants.js';
import type { EnkaCharacter, EnkaRelic, EnkaShowcase } from './enka.types.js';

/** Forma inesperada; `ruta` apunta al campo sin incluir ningún valor. */
export class EnkaShapeError extends Error {
  constructor(readonly ruta: string) {
    super(`forma inesperada en ${ruta}`);
    this.name = 'EnkaShapeError';
  }
}

const SLOT_BY_TYPE: Record<number, RelicSlot> = {
  1: 'HEAD',
  2: 'HAND',
  3: 'BODY',
  4: 'FOOT',
  5: 'NECK',
  6: 'OBJECT',
};

const MAX_PERSONAJES = 50;
const MAX_TRAZAS = 100;
const MAX_TEXTO = 1000;

type Obj = Record<string, unknown>;

function obj(value: unknown, ruta: string): Obj {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new EnkaShapeError(ruta);
  }
  return value as Obj;
}

function arr(value: unknown, ruta: string, max: number): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > max) {
    throw new EnkaShapeError(ruta);
  }
  return value;
}

/** Entero dentro de [min, max]; si falta usa `porDefecto` (undefined = obligatorio). */
function int(
  value: unknown,
  ruta: string,
  min: number,
  max: number,
  porDefecto?: number,
): number {
  if (value === undefined && porDefecto !== undefined) return porDefecto;
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new EnkaShapeError(ruta);
  }
  return value;
}

/** Los Trazacaminos usan los ids 8001-8999: impar masculino, par femenino. */
const esTrazacaminos = (id: number) => id >= 8000 && id < 9000;

function parseRelic(raw: unknown, ruta: string): EnkaRelic {
  const r = obj(raw, ruta);
  const type = int(r.type, `${ruta}.type`, 1, 6);
  const subs = arr(r.subAffixList, `${ruta}.subAffixList`, 4).map((s, i) => {
    const sub = obj(s, `${ruta}.subAffixList[${i}]`);
    return {
      affix_id: int(sub.affixId, `${ruta}.subAffixList[${i}].affixId`, 1, 9999),
      count: int(sub.cnt, `${ruta}.subAffixList[${i}].cnt`, 1, 10),
      steps: int(sub.step, `${ruta}.subAffixList[${i}].step`, 0, 20, 0),
    };
  });
  if (new Set(subs.map((s) => s.affix_id)).size !== subs.length) {
    throw new EnkaShapeError(`${ruta}.subAffixList`);
  }
  return {
    slot: SLOT_BY_TYPE[type],
    relic_id: int(r.tid, `${ruta}.tid`, 1, 99_999_999),
    level: int(r.level, `${ruta}.level`, 0, 15, 0),
    main_affix_id: int(r.mainAffixId, `${ruta}.mainAffixId`, 1, 9999),
    sub_affixes: subs,
  };
}

function parseCharacter(raw: unknown, ruta: string): EnkaCharacter {
  const a = obj(raw, ruta);
  const variantId = int(a.avatarId, `${ruta}.avatarId`, 1, 999_999);
  // Para el Trazacaminos par se usan los datos del impar, que son los que tenemos.
  const characterId =
    esTrazacaminos(variantId) && variantId % 2 === 0
      ? variantId - 1
      : variantId;

  const traces = arr(a.skillTreeList, `${ruta}.skillTreeList`, MAX_TRAZAS).map(
    (t, i) => {
      const trace = obj(t, `${ruta}.skillTreeList[${i}]`);
      const pointId = int(
        trace.pointId,
        `${ruta}.skillTreeList[${i}].pointId`,
        1,
        999_999_999,
      );
      const prefijo = Math.floor(pointId / 1000);
      return {
        point_id:
          esTrazacaminos(prefijo) && prefijo % 2 === 0
            ? pointId - 1000
            : pointId,
        level: int(trace.level, `${ruta}.skillTreeList[${i}].level`, 1, 99),
      };
    },
  );
  if (new Set(traces.map((t) => t.point_id)).size !== traces.length) {
    throw new EnkaShapeError(`${ruta}.skillTreeList`);
  }

  const relics = arr(a.relicList, `${ruta}.relicList`, 6).map((r, i) =>
    parseRelic(r, `${ruta}.relicList[${i}]`),
  );
  if (new Set(relics.map((r) => r.slot)).size !== relics.length) {
    throw new EnkaShapeError(`${ruta}.relicList`);
  }

  let cono = {
    light_cone_id: null as number | null,
    light_cone_level: null as number | null,
    light_cone_promotion: null as number | null,
    light_cone_superimposition: null as number | null,
  };
  if (a.equipment !== undefined && a.equipment !== null) {
    const e = obj(a.equipment, `${ruta}.equipment`);
    cono = {
      light_cone_id: int(e.tid, `${ruta}.equipment.tid`, 1, 99_999_999),
      light_cone_level: int(e.level, `${ruta}.equipment.level`, 1, 80),
      light_cone_promotion: int(
        e.promotion,
        `${ruta}.equipment.promotion`,
        0,
        6,
        0,
      ),
      light_cone_superimposition: int(e.rank, `${ruta}.equipment.rank`, 1, 5),
    };
  }

  return {
    character_id: characterId,
    variant_id: variantId,
    level: int(a.level, `${ruta}.level`, 1, 80),
    promotion: int(a.promotion, `${ruta}.promotion`, 0, 6, 0),
    eidolon: int(a.rank, `${ruta}.rank`, 0, 6, 0),
    enhanced_id:
      a.enhancedId === undefined || a.enhancedId === null
        ? null
        : int(a.enhancedId, `${ruta}.enhancedId`, 1, 9999),
    traces,
    ...cono,
    relics,
  };
}

const acotar = (valor: number, min: number, max: number) =>
  Math.min(max, Math.max(min, valor));

/**
 * Valida TODA la respuesta de `/api/hsr/uid/<uid>` y la traduce a nuestro
 * modelo. Cualquier forma, rango o tipo inesperado lanza `EnkaShapeError`: no se
 * devuelve nada a medias (R17). Lo que Enka omite por valer 0 se completa.
 */
export function parseEnkaShowcase(raw: unknown, uid: string): EnkaShowcase {
  const root = obj(raw, 'respuesta');
  const info = obj(root.detailInfo, 'detailInfo');

  // La respuesta tiene que ser de la cuenta que se pidió.
  for (const [valor, ruta] of [
    [root.uid, 'uid'],
    [info.uid, 'detailInfo.uid'],
  ] as const) {
    if (valor !== undefined && String(valor) !== uid) {
      throw new EnkaShapeError(ruta);
    }
  }

  if (
    root.ttl !== undefined &&
    (typeof root.ttl !== 'number' || !Number.isFinite(root.ttl))
  ) {
    throw new EnkaShapeError('ttl');
  }
  const ttl = typeof root.ttl === 'number' ? Math.ceil(root.ttl) : 60;

  if (typeof info.nickname !== 'string' || info.nickname.length > 100) {
    throw new EnkaShapeError('detailInfo.nickname');
  }
  if (
    info.signature !== undefined &&
    info.signature !== null &&
    (typeof info.signature !== 'string' || info.signature.length > MAX_TEXTO)
  ) {
    throw new EnkaShapeError('detailInfo.signature');
  }
  if (
    info.isDisplayAvatar !== undefined &&
    typeof info.isDisplayAvatar !== 'boolean'
  ) {
    throw new EnkaShapeError('detailInfo.isDisplayAvatar');
  }

  const lista = arr(
    info.avatarDetailList,
    'detailInfo.avatarDetailList',
    MAX_PERSONAJES,
  );
  // Un personaje puede venir como apoyo (`_assist`) y como parte del perfil, y
  // las dos variantes del Trazacaminos son uno solo: cuenta una vez y gana el
  // del perfil. Conserva la posición de la primera aparición.
  const porId = new Map<number, { personaje: EnkaCharacter; apoyo: boolean }>();
  lista.forEach((item, i) => {
    const ruta = `detailInfo.avatarDetailList[${i}]`;
    const personaje = parseCharacter(item, ruta);
    const apoyo = (item as Obj)._assist === true;
    const previo = porId.get(personaje.character_id);
    if (!previo || (previo.apoyo && !apoyo)) {
      porId.set(personaje.character_id, { personaje, apoyo });
    }
  });

  return {
    uid,
    apodo: info.nickname,
    nivel: int(info.level, 'detailInfo.level', 0, 100, 0),
    firma: typeof info.signature === 'string' ? info.signature : null,
    ttlSegundos: acotar(ttl, 60, 3600),
    mostrados: info.isDisplayAvatar === true,
    personajes: [...porId.values()].map((p) => p.personaje),
  };
}

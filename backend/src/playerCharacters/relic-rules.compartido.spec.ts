import { readFileSync } from 'node:fs';
import {
  claveAfijo,
  type CatalogoAfijo,
  type CatalogoDatos,
  type CatalogoNodo,
  type CatalogoReliquia,
  type CatalogoSubAfijo,
} from './catalogo-juego.js';
import { validarBuild, type CuerpoReliquia } from './validar-build.js';

/**
 * Casos de las reglas de las reliquias compartidos con la web (T10b):
 * `web/app/features/player-characters/utils/relic-rules.test.ts` corre los mismos contra
 * `relic-rules.ts`. Los casos están en `backend/test/fixtures/build-rules.cases.json` (clave `reliquias`);
 * si una regla cambia, cambian el archivo y los dos lados.
 */
interface AfijoApi {
  grupo: number;
  afijo: number;
  propiedad: string;
  nombre: string;
  esPorcentaje: boolean;
  base: number;
  paso: number;
  pasosPorMejora?: number;
}

interface Casos {
  catalogo: {
    personajes: Record<
      string,
      { name: string; path: string; altIcon: string | null }
    >;
    arboles: Record<string, CatalogoNodo[]>;
  };
  reliquias: {
    catalogo: {
      relics: CatalogoReliquia[];
      affixes: { principales: AfijoApi[]; substats: AfijoApi[] };
    };
    casos: {
      nombre: string;
      reliquias: CuerpoReliquia[];
      esperado: { campos: string[] };
    }[];
  };
}

const datos: Casos = JSON.parse(
  readFileSync(
    new URL('../../test/fixtures/build-rules.cases.json', import.meta.url),
    'utf8',
  ),
);

const PERSONAJE = 1001;

const afijo = (a: AfijoApi): CatalogoAfijo => ({
  group_id: a.grupo,
  affix_id: a.afijo,
  property: a.propiedad,
  name: a.nombre,
  is_percent: a.esPorcentaje,
  base: a.base,
  step: a.paso,
});

const catalogo = (): CatalogoDatos => {
  const base = datos.catalogo.personajes[String(PERSONAJE)];
  const { relics, affixes } = datos.reliquias.catalogo;
  return {
    personajes: new Map([
      [
        PERSONAJE,
        {
          id: PERSONAJE,
          name: base.name,
          rarity: 5,
          path: base.path,
          element: 'Fire',
          icon: 'i',
          preview: 'v',
          portrait: 'p',
          alt_icon: null,
          alt_preview: null,
          alt_portrait: null,
        },
      ],
    ]),
    conos: new Map(),
    reliquias: new Map(relics.map((r) => [r.id, r])),
    sets: new Map(),
    principales: new Map(
      affixes.principales.map((a) => [claveAfijo(a.grupo, a.afijo), afijo(a)]),
    ),
    substats: new Map(
      affixes.substats.map((a): [string, CatalogoSubAfijo] => [
        claveAfijo(a.grupo, a.afijo),
        { ...afijo(a), step_num: a.pasosPorMejora ?? 0 },
      ]),
    ),
    arboles: new Map([
      [PERSONAJE, datos.catalogo.arboles[String(PERSONAJE)] ?? []],
    ]),
  };
};

describe('validarBuild: reglas de las reliquias compartidas con la web', () => {
  it.each(datos.reliquias.casos.map((c) => [c.nombre, c] as const))(
    '%s',
    (_nombre, caso) => {
      const r = validarBuild(
        PERSONAJE,
        { nivel: 80, ascension: 6, reliquias: caso.reliquias },
        catalogo(),
      );
      const campos =
        r.tipo === 'invalida'
          ? [...new Set(r.errores.map((e) => e.campo))].sort()
          : [];
      expect(r.tipo).not.toBe('personaje_desconocido');
      expect(campos).toEqual(caso.esperado.campos);
    },
  );
});

import { readFileSync } from 'node:fs';
import type { CatalogoDatos, CatalogoNodo } from './catalogo-juego.js';
import { validarBuild, type CuerpoBuild } from './validar-build.js';

/**
 * Casos compartidos con la web: `web/app/features/player-characters/utils/build-rules.test.ts`
 * corre los mismos contra `build-rules.ts`. Si una regla cambia, cambia el archivo y los dos lados.
 */
interface Casos {
  catalogo: {
    personajes: Record<
      string,
      { name: string; path: string; altIcon: string | null }
    >;
    conos: Record<string, string>;
    arboles: Record<string, CatalogoNodo[]>;
  };
  casos: {
    nombre: string;
    personaje: number;
    cuerpo: CuerpoBuild;
    esperado: {
      campos: string[];
      trazas?: { pointId: number; nivel: number }[];
    };
  }[];
}

const { catalogo: datos, casos }: Casos = JSON.parse(
  readFileSync(
    new URL('../../test/fixtures/build-rules.cases.json', import.meta.url),
    'utf8',
  ),
);

const catalogo = (): CatalogoDatos => {
  const imagenes = { icon: 'i', preview: 'v', portrait: 'p' };
  return {
    personajes: new Map(
      Object.entries(datos.personajes).map(([id, p]) => [
        Number(id),
        {
          id: Number(id),
          name: p.name,
          rarity: 5,
          path: p.path,
          element: 'Fire',
          ...imagenes,
          alt_icon: p.altIcon,
          alt_preview: p.altIcon,
          alt_portrait: p.altIcon,
        },
      ]),
    ),
    conos: new Map(
      Object.entries(datos.conos).map(([id, path]) => [
        Number(id),
        { id: Number(id), name: 'Cono', rarity: 5, path, ...imagenes },
      ]),
    ),
    reliquias: new Map(),
    sets: new Map(),
    principales: new Map(),
    substats: new Map(),
    arboles: new Map(
      Object.entries(datos.arboles).map(([id, nodos]) => [Number(id), nodos]),
    ),
  };
};

describe('validarBuild: casos compartidos con la web', () => {
  it.each(casos.map((c) => [c.nombre, c] as const))('%s', (_nombre, caso) => {
    const r = validarBuild(caso.personaje, caso.cuerpo, catalogo());

    if (caso.esperado.campos.length > 0) {
      expect(r.tipo).toBe('invalida');
      if (r.tipo !== 'invalida') return;
      expect([...new Set(r.errores.map((e) => e.campo))].sort()).toEqual(
        caso.esperado.campos,
      );
      return;
    }
    expect(r.tipo).toBe('ok');
    if (r.tipo !== 'ok') return;
    expect(
      r.personaje.traces.map((t) => ({ pointId: t.point_id, nivel: t.level })),
    ).toEqual(caso.esperado.trazas);
  });
});

import { readFileSync, writeFileSync } from 'node:fs';
import {
  catalogoDeFixture,
  cuerpoDe,
  personajesDeEnka,
} from './catalogo-fixture.fake-spec.js';
import { desdeEnka, vistaPersonaje } from './personaje-vista.js';
import { validarBuild } from './validar-build.js';

/**
 * `test/fixtures/enka-showcase.ida-y-vuelta.json` guarda, de cada personaje de la respuesta de ejemplo de
 * Enka, la vista que devuelve `GET /player-characters` y el cuerpo del `PUT` que lo guarda igual. La web
 * (`player-character.draft.test.ts`) arma el borrador desde la vista y exige ese mismo cuerpo: cargar y
 * guardar sin tocar nada no cambia el personaje. Para regenerarlo: `ACTUALIZAR_FIXTURES=1 pnpm test`.
 */
const ARCHIVO = new URL(
  '../../test/fixtures/enka-showcase.ida-y-vuelta.json',
  import.meta.url,
);

const calculado = () =>
  personajesDeEnka().map((personaje) => {
    const cuerpo = cuerpoDe(personaje);
    return {
      characterId: personaje.character_id,
      vista: vistaPersonaje(desdeEnka(personaje), catalogoDeFixture()),
      cuerpo: {
        ...cuerpo,
        trazas: [...(cuerpo.trazas ?? [])].sort((a, b) => a.pointId - b.pointId),
      },
    };
  });

if (process.env.ACTUALIZAR_FIXTURES) {
  const lineas = calculado().map((c) => JSON.stringify(c));
  writeFileSync(ARCHIVO, `[\n${lineas.join(',\n')}\n]\n`);
}

describe('ida y vuelta de los personajes de Enka (fixture de la web)', () => {
  it('el archivo guardado coincide con lo que calcula el servidor', () => {
    expect(JSON.parse(readFileSync(ARCHIVO, 'utf8'))).toEqual(
      JSON.parse(JSON.stringify(calculado())),
    );
  });

  it.each(calculado().map((c) => [c.characterId, c] as const))(
    'el cuerpo del personaje %i lo acepta validarBuild',
    (_id, { characterId, cuerpo }) => {
      expect(validarBuild(characterId, cuerpo, catalogoDeFixture()).tipo).toBe(
        'ok',
      );
    },
  );
});

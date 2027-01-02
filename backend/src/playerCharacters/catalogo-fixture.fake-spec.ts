/**
 * Catálogo real recortado a lo que usa `test/fixtures/enka-showcase.json`
 * (leído de la API y de StarRailRes). El sufijo `-spec.ts` lo deja fuera del build.
 */
import { readFileSync } from 'node:fs';
import { parseEnkaShowcase } from '../enka/enka-showcase.parser.js';
import type { EnkaCharacter } from '../enka/enka.types.js';
import { claveAfijo, type CatalogoDatos } from './catalogo-juego.js';
import type { CuerpoBuild } from './validar-build.js';

const leer = (ruta: string) =>
  JSON.parse(readFileSync(new URL(ruta, import.meta.url), 'utf8'));

const fixture = leer('./catalogo-enka-showcase.fixture.json');

export function catalogoDeFixture(): CatalogoDatos {
  const imagenes = { icon: 'i', preview: 'v', portrait: 'p' };
  const conAlterno = (altIcon: string | null) => ({
    alt_icon: altIcon,
    alt_preview: altIcon,
    alt_portrait: altIcon,
  });
  return {
    personajes: new Map(
      Object.entries<any>(fixture.personajes).map(([id, p]) => [
        Number(id),
        {
          id: Number(id),
          name: p.name,
          rarity: p.rarity,
          path: p.path,
          element: 'Fire',
          ...imagenes,
          ...conAlterno(p.altIcon),
        },
      ]),
    ),
    conos: new Map(
      Object.entries<any>(fixture.conos).map(([id, c]) => [
        Number(id),
        {
          id: Number(id),
          name: 'Cono',
          rarity: c.rarity,
          path: c.path,
          ...imagenes,
        },
      ]),
    ),
    reliquias: new Map(
      Object.entries<any>(fixture.reliquias).map(([id, r]) => [
        Number(id),
        { id: Number(id), name: 'Pieza', icon: 'x', ...r },
      ]),
    ),
    sets: new Map(),
    principales: new Map(
      fixture.principales.map((a: any) => [
        claveAfijo(a.group_id, a.affix_id),
        { ...a, name: a.property },
      ]),
    ),
    substats: new Map(
      fixture.substats.map((a: any) => [
        claveAfijo(a.group_id, a.affix_id),
        { ...a, name: a.property },
      ]),
    ),
    arboles: new Map(
      Object.entries<any>(fixture.personajes).map(([id, p]) => [
        Number(id),
        p.arbol,
      ]),
    ),
  };
}

/** Los personajes de la respuesta de ejemplo de Enka, ya traducidos. */
export function personajesDeEnka(): EnkaCharacter[] {
  const respuesta = leer('../../test/fixtures/enka-showcase.json');
  return parseEnkaShowcase(respuesta, '600000000').personajes;
}

/** El cuerpo del PUT que guarda exactamente ese personaje. */
export function cuerpoDe(c: EnkaCharacter): CuerpoBuild {
  return {
    nivel: c.level,
    ascension: c.promotion,
    eidolon: c.eidolon,
    mejoradoId: c.enhanced_id,
    varianteId: c.variant_id,
    trazas: c.traces.map((t) => ({ pointId: t.point_id, nivel: t.level })),
    conoDeLuz:
      c.light_cone_id === null
        ? null
        : {
            id: c.light_cone_id,
            nivel: c.light_cone_level!,
            ascension: c.light_cone_promotion!,
            superposicion: c.light_cone_superimposition!,
          },
    reliquias: c.relics.map((r) => ({
      ranura: r.slot,
      id: r.relic_id,
      nivel: r.level,
      principal: r.main_affix_id,
      substats: r.sub_affixes.map((s) => ({
        afijoId: s.affix_id,
        cantidad: s.count,
        mejoras: s.steps,
      })),
    })),
  };
}

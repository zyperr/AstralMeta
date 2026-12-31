/**
 * La lectura real del catálogo contra PostgreSQL: lo que `validarBuild` necesita
 * (árbol de trazas por personaje, `maxLevel` y `step_num`) sale de las tablas.
 * Solo corre con `PG_TEST_URL` apuntando a una base cuyo nombre incluya `test`.
 */
import { DataSource } from 'typeorm';
import { Character } from '../entities/character.entity.js';
import { CharacterPromotion } from '../entities/character-promotion.entity.js';
import { CharacterRank } from '../entities/character-rank.entity.js';
import { CharacterSkill } from '../entities/character_skills.entities.js';
import { CharacterSkillTree } from '../entities/chatacter_skill_tree.entity.js';
import { Item } from '../entities/items.entity.js';
import { PromotionMaterial } from '../entities/promotion-material.entity.js';
import { Relic } from '../entities/relics.entity.js';
import { LightCones } from '../lightCones/lightCone.entity.js';
import { RelicMainAffix } from '../relics/relic-main-affix.entity.js';
import { RelicSet } from '../relics/relic-set.entity.js';
import { RelicSubAffix } from '../relics/relic-sub-affix.entity.js';
import { CatalogoJuegoTypeOrm, claveAfijo } from './catalogo-juego.js';

const URL_PRUEBA = process.env.PG_TEST_URL?.trim();

describe.skipIf(!URL_PRUEBA)('PostgreSQL real: catálogo del juego', () => {
  let ds: DataSource;
  let catalogo: CatalogoJuegoTypeOrm;

  beforeAll(async () => {
    const nombre = new URL(URL_PRUEBA!).pathname.slice(1);
    if (!/test/.test(nombre) || nombre === 'astral_meta') {
      throw new Error(
        'PG_TEST_URL debe apuntar a una base descartable de pruebas',
      );
    }
    ds = new DataSource({
      type: 'postgres',
      url: URL_PRUEBA,
      entities: [
        Character,
        CharacterPromotion,
        CharacterRank,
        CharacterSkill,
        CharacterSkillTree,
        Item,
        PromotionMaterial,
        LightCones,
        Relic,
        RelicSet,
        RelicMainAffix,
        RelicSubAffix,
      ],
      synchronize: true,
    });
    await ds.initialize();
    catalogo = new CatalogoJuegoTypeOrm(ds);
  });

  afterAll(async () => {
    await ds?.destroy();
  });

  beforeEach(async () => {
    await ds.query('TRUNCATE characters, relics, relic_sets CASCADE');
    await ds.query('TRUNCATE relic_main_affixes, relic_sub_affixes');
    for (const id of [1001, 1002]) {
      await ds.query(
        `INSERT INTO characters (id, name, rarity, path, element, icon, preview, portrait) VALUES ($1, 'P', 5, 'Rogue', 'Fire', 'i', 'v', 'p')`,
        [id],
      );
    }
    const nodo = (id: number, personaje: number, previas: number[]) =>
      ds.query(
        `INSERT INTO character_skill_trees (id, max_level, anchor, pre_points, levels, character_id) VALUES ($1, 2, 'Point01', $2, $3, $4)`,
        [
          id,
          previas,
          JSON.stringify([
            {
              level: 0,
              promotion: 0,
              materials: [{ item_id: 1, quantity: 2 }],
            },
            { level: 30, promotion: 2, materials: [] },
          ]),
          personaje,
        ],
      );
    await nodo(1001001, 1001, []);
    await nodo(1001002, 1001, [1001001]);
    await nodo(1002001, 1002, []);
    await ds.query(
      `INSERT INTO relics (id, "setId", name, rarity, type, "maxLevel", "mainAffixId", "subAffixId", icon) VALUES (61011, 101, 'Casco', 5, 'HEAD', 15, 1, 5, 'x')`,
    );
    await ds.query(
      `INSERT INTO relic_main_affixes (group_id, affix_id, property, name, is_percent, base, step) VALUES (1, 1, 'HPDelta', 'PV', false, 100, 10), (1, 2, 'CriticalChanceBase', 'CRIT', true, 0.1, 0.01)`,
    );
    await ds.query(
      `INSERT INTO relic_sub_affixes (group_id, affix_id, property, name, is_percent, base, step, step_num) VALUES (5, 3, 'AttackAddedRatio', 'ATQ', true, 0.03, 0.005, 2)`,
    );
  });

  it('trae el árbol de los personajes pedidos, sin materiales, y solo de esos', async () => {
    const datos = await catalogo.cargar({
      personajes: [1001],
      conos: [],
      reliquias: [],
      arboles: [1001],
    });

    expect([...datos.arboles.keys()]).toEqual([1001]);
    expect(datos.arboles.get(1001)).toEqual([
      {
        id: 1001001,
        max_level: 2,
        pre_points: [],
        levels: [
          { level: 0, promotion: 0 },
          { level: 30, promotion: 2 },
        ],
      },
      {
        id: 1001002,
        max_level: 2,
        pre_points: [1001001],
        levels: [
          { level: 0, promotion: 0 },
          { level: 30, promotion: 2 },
        ],
      },
    ]);
  });

  it('sin pedir árboles no los lee', async () => {
    const datos = await catalogo.cargar({
      personajes: [1001],
      conos: [],
      reliquias: [],
    });

    expect(datos.arboles.size).toBe(0);
  });

  it('la pieza trae su maxLevel y los substats su step_num', async () => {
    const datos = await catalogo.cargar({
      personajes: [],
      conos: [],
      reliquias: [61011],
    });

    expect(datos.reliquias.get(61011)).toMatchObject({
      type: 'HEAD',
      maxLevel: 15,
      rarity: 5,
    });
    expect([...datos.principales.keys()].sort()).toEqual(
      [claveAfijo(1, 1), claveAfijo(1, 2)].sort(),
    );
    expect(datos.substats.get(claveAfijo(5, 3))).toMatchObject({
      property: 'AttackAddedRatio',
      step_num: 2,
    });
  });
});

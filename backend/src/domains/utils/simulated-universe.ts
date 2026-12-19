/**
 * Funciones puras de los mundos del Universo Simulado: se leen de RogueAreaConfig.json (Dimbreath),
 * se enlazan con los ítems por su texto de obtención y se les busca la imagen en la wiki de Fandom.
 */

import type { DimbreathRogueAreaRow } from '../../interfaces/api_interfaces/dimbreath.interfaces.js';
import { cleanWikiText, parseInfobox, wikiFileKey } from './wiki-parsers.js';

/** Tipo de dominio de los mundos del Universo Simulado (coincide con DOMAIN_TYPES). */
export const SIMULATED_UNIVERSE_TYPE = 'SIMULATED_UNIVERSE' as const;

/** Mundo del Universo Simulado según su fila de menor dificultad en RogueAreaConfig.json. */
export interface SimulatedWorld {
  /** Número de mundo (AreaProgress, 1..99). */
  world: number;
  /** RogueAreaID de la fila elegida. */
  areaId: number;
  /** Hash del nombre en el TextMap; null si la fila no lo trae. */
  nameHash: string | null;
  /** MonsterTemplateID de los jefes (DisplayMonsterMap). */
  bossIds: number[];
  /** MonsterTemplateID de los enemigos destacados (DisplayMonsterMap2), sin los que ya son jefes. */
  featuredIds: number[];
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Quita las etiquetas `<…>` y colapsa los espacios repetidos. */
const stripTags = (value: string): string =>
  value
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** Ids (enteros base 10) de las keys de un mapa de monstruos; descarta NaN y repetidos, en orden. */
function parseMonsterKeys(map: unknown): number[] {
  if (!map || typeof map !== 'object' || Array.isArray(map)) return [];
  const ids: number[] = [];
  for (const key of Object.keys(map)) {
    const id = parseInt(key, 10);
    if (!Number.isNaN(id) && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

/**
 * Mundos del Universo Simulado a partir de RogueAreaConfig.json. Solo cuentan las filas con
 * AreaProgress entero entre 1 y 99 (las demás son otros modos). Por mundo se queda con la fila de
 * menor Difficulty (empate: menor RogueAreaID). Devuelve [] si la entrada no es un array.
 */
export function parseRogueAreas(rows: unknown): SimulatedWorld[] {
  if (!Array.isArray(rows)) return [];

  const best = new Map<number, DimbreathRogueAreaRow>();
  for (const row of rows as Partial<DimbreathRogueAreaRow>[]) {
    if (!row || typeof row !== 'object') continue;
    const {
      AreaProgress: world,
      RogueAreaID: areaId,
      Difficulty: difficulty,
    } = row;
    if (!isNumber(areaId) || !isNumber(difficulty)) continue;
    if (
      !isNumber(world) ||
      !Number.isInteger(world) ||
      world < 1 ||
      world >= 100
    ) {
      continue;
    }
    const current = best.get(world);
    if (
      !current ||
      difficulty < current.Difficulty ||
      (difficulty === current.Difficulty && areaId < current.RogueAreaID)
    ) {
      best.set(world, row as DimbreathRogueAreaRow);
    }
  }

  return [...best.entries()]
    .sort(([a], [b]) => a - b)
    .map(([world, row]) => {
      const bossIds = parseMonsterKeys(row.DisplayMonsterMap);
      const featuredIds = parseMonsterKeys(row.DisplayMonsterMap2).filter(
        (id) => !bossIds.includes(id),
      );
      const hash = row.AreaNameID?.Hash;
      return {
        world,
        areaId: row.RogueAreaID,
        nameHash: typeof hash === 'string' && hash ? hash : null,
        bossIds,
        featuredIds,
      };
    });
}

/**
 * Nombre del dominio de un mundo: `Universo Simulado: Mundo N`. Si el nombre del juego (sin etiquetas)
 * no está vacío y no es simplemente "Mundo N", se agrega ` — <nombre>`.
 */
export function simulatedWorldName(
  world: number,
  gameName: string | null,
): string {
  const base = `Universo Simulado: Mundo ${world}`;
  const clean = gameName ? stripTags(gameName) : '';
  if (!clean || clean.toLowerCase() === `mundo ${world}`) return base;
  return `${base} — ${clean}`;
}

const WORLD_FROM_COME_FROM = /mundo\s+(\d+)\s+del\s+universo\s+simulado/i;

/**
 * Número de mundo de un texto de obtención como "Dispositivo de inmersión del Mundo 3 del Universo
 * Simulado". Devuelve null si no coincide o si el número no está entre 1 y 99.
 */
export function worldFromComeFrom(text: string): number | null {
  const match = WORLD_FROM_COME_FROM.exec(text);
  if (!match) return null;
  const world = parseInt(match[1], 10);
  return world >= 1 && world <= 99 ? world : null;
}

/** Texto de obtención de los ítems que sueltan los enemigos del Universo Simulado (sin mundo concreto). */
export const SIMULATED_UNIVERSE_ENEMY_SOURCE =
  'De enemigos en el Universo Simulado';

/** Indica si el texto de obtención es la fuente genérica de enemigos del Universo Simulado. */
export function isSimulatedUniverseEnemySource(text: string): boolean {
  return (
    text.trim().toLowerCase() === SIMULATED_UNIVERSE_ENEMY_SOURCE.toLowerCase()
  );
}

/**
 * Enlaza ítems con los dominios de los mundos del Universo Simulado.
 * a) Texto "… Mundo N del Universo Simulado" -> dominio del mundo N (si existe).
 * b) Fuente "De enemigos en el Universo Simulado" -> solo los mundos donde algún enemigo (jefe o
 *    destacado) suelta el ítem según `enemyDrops`; si ninguno lo suelta no se enlaza.
 * c) Cualquier otra fuente no enlaza nada.
 * Sin pares repetidos; si un par sale por ambas reglas cuenta en `byWorldText`. Orden: domainId, itemId.
 */
export function linkSimulatedUniverseItems(input: {
  worlds: { world: number; domainId: number; enemyIds: number[] }[];
  items: { id: number; comeFrom: string[] | null }[];
  enemyDrops: Map<number, Set<number>>;
}): {
  links: { domainId: number; itemId: number }[];
  byWorldText: number;
  byEnemies: number;
} {
  const pairs = new Map<string, { domainId: number; itemId: number }>();
  let byWorldText = 0;
  let byEnemies = 0;

  const add = (domainId: number, itemId: number): boolean => {
    const key = `${domainId}:${itemId}`;
    if (pairs.has(key)) return false;
    pairs.set(key, { domainId, itemId });
    return true;
  };

  // Regla a: primero todos los enlaces por texto, así un par repetido cuenta en byWorldText.
  for (const item of input.items) {
    for (const text of item.comeFrom ?? []) {
      const world = worldFromComeFrom(text);
      if (world === null) continue;
      for (const entry of input.worlds) {
        if (entry.world === world && add(entry.domainId, item.id))
          byWorldText++;
      }
    }
  }

  // Regla b: la fuente genérica de enemigos solo enlaza donde algún enemigo suelta el ítem.
  for (const item of input.items) {
    if (!(item.comeFrom ?? []).some(isSimulatedUniverseEnemySource)) continue;
    for (const entry of input.worlds) {
      const drops = entry.enemyIds.some((id) =>
        input.enemyDrops.get(id)?.has(item.id),
      );
      if (drops && add(entry.domainId, item.id)) byEnemies++;
    }
  }

  const links = [...pairs.values()].sort(
    (a, b) => a.domainId - b.domainId || a.itemId - b.itemId,
  );
  return { links, byWorldText, byEnemies };
}

const WORLD_TITLE = /^World\s+(\d+)$/i;

/** Número de mundo de un texto "World N"; null si no coincide exactamente o está fuera de 1..99. */
function worldFromTitle(text: string): number | null {
  const match = WORLD_TITLE.exec(text.trim());
  if (!match) return null;
  const world = parseInt(match[1], 10);
  return world >= 1 && world <= 99 ? world : null;
}

/**
 * Imagen de cada mundo a partir de las páginas de la categoría "Simulated Universe World" de la wiki
 * (título -> wikitexto). El número sale del `title` del `Domain Infobox` o, si no sirve, del último
 * segmento del título de la página (ambos con la forma exacta "World N"). Devuelve mundo -> nombre
 * de archivo (wikiFileKey); si dos páginas dan el mismo mundo gana la primera. Sin emparejamiento difuso.
 */
export function parseWorldImages(
  pages: Map<string, string>,
): Map<number, string> {
  const images = new Map<number, string>();
  for (const [pageTitle, wikitext] of pages) {
    const infobox = parseInfobox(wikitext, 'Domain Infobox');
    if (!infobox) continue;
    const image = infobox.image?.trim();
    if (!image) continue;
    const segments = pageTitle.split('/');
    const world =
      worldFromTitle(cleanWikiText(infobox.title ?? '')) ??
      worldFromTitle(segments[segments.length - 1]);
    if (world === null || images.has(world)) continue;
    images.set(world, wikiFileKey(image));
  }
  return images;
}

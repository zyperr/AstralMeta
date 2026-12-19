/**
 * Parsers puros del wikitexto de la wiki de Fandom de Honkai: Star Rail. Se usan para
 * completar dominios (ubicaciones) y enemigos (imagen) cuando Dimbreath no trae esos datos.
 */

import type {
  DimbreathPlaneRow,
  DimbreathWorldRow,
} from '../../interfaces/api_interfaces/dimbreath.interfaces.js';

export interface WikiLocation {
  world: string;
  area: string;
}

export interface NamePair {
  en: string;
  es: string;
}

/** Quita las etiquetas `<…>` y colapsa los espacios repetidos. */
const stripTags = (value: string): string =>
  value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

/** Nombre de plantilla comparable: sin mayúsculas, espacios ni guiones bajos. */
const templateKey = (value: string): string =>
  value.toLowerCase().replace(/[\s_]+/g, '');

/**
 * Posición del `}}` que cierra la plantilla abierta en `start` (índice del `{{`),
 * contando llaves anidadas. -1 si no cierra.
 */
function findTemplateEnd(text: string, start: number): number {
  let depth = 0;
  let i = start;
  while (i < text.length - 1) {
    const pair = text.slice(i, i + 2);
    if (pair === '{{') {
      depth++;
      i += 2;
    } else if (pair === '}}') {
      depth--;
      i += 2;
      if (depth === 0) return i - 2;
    } else {
      i++;
    }
  }
  return -1;
}

/** Separa por `|` de nivel superior (ignora los que están dentro de `{{…}}` y `[[…]]`). */
function splitTopLevel(body: string): string[] {
  const parts: string[] = [];
  let braces = 0;
  let brackets = 0;
  let current = '';
  for (let i = 0; i < body.length; i++) {
    const pair = body.slice(i, i + 2);
    if (pair === '{{') {
      braces++;
      current += pair;
      i++;
    } else if (pair === '}}') {
      braces = Math.max(0, braces - 1);
      current += pair;
      i++;
    } else if (pair === '[[') {
      brackets++;
      current += pair;
      i++;
    } else if (pair === ']]') {
      brackets = Math.max(0, brackets - 1);
      current += pair;
      i++;
    } else if (body[i] === '|' && braces === 0 && brackets === 0) {
      parts.push(current);
      current = '';
    } else {
      current += body[i];
    }
  }
  parts.push(current);
  return parts;
}

/**
 * Lee los parámetros nombrados de la plantilla `templateName` (ignora mayúsculas, espacios y
 * guiones bajos). Devuelve clave -> valor recortados, o null si la plantilla no está.
 */
export function parseInfobox(
  wikitext: string,
  templateName: string,
): Record<string, string> | null {
  const wanted = templateKey(templateName);
  let from = 0;
  while (from < wikitext.length) {
    const start = wikitext.indexOf('{{', from);
    if (start === -1) return null;
    const end = findTemplateEnd(wikitext, start);
    if (end === -1) return null;
    const parts = splitTopLevel(wikitext.slice(start + 2, end));
    if (templateKey(parts[0]) === wanted) {
      const params: Record<string, string> = {};
      for (const part of parts.slice(1)) {
        const eq = part.indexOf('=');
        if (eq === -1) continue;
        const key = part.slice(0, eq).trim();
        if (key) params[key] = part.slice(eq + 1).trim();
      }
      return params;
    }
    // No es la plantilla buscada: sigue después de su apertura (puede haber otra anidada o contigua).
    from = start + 2;
  }
  return null;
}

/** `[[A|B]]` -> B, `[[A]]` -> A; quita etiquetas `<…>` y espacios repetidos. */
export function cleanWikiText(value: string): string {
  return stripTags(
    value.replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1'),
  );
}

/** Nombre comparable entre el juego y la wiki. */
export function normalizeName(name: string): string {
  return name
    .replace(/<[^>]*>/g, '')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** Parte posterior al primer `": "`; si no hay, el nombre entero. */
export function domainShortName(enName: string): string {
  const index = enName.indexOf(': ');
  return index === -1 ? enName : enName.slice(index + 2);
}

/** Quita un paréntesis final (puede traer paréntesis anidados); si no hay, deja el texto. */
function stripTrailingParenthesis(value: string): string {
  const text = value.trim();
  if (!text.endsWith(')')) return text;
  let depth = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === ')') depth++;
    else if (text[i] === '(') {
      depth--;
      if (depth === 0) {
        const rest = text.slice(0, i).trim();
        return rest || text;
      }
    }
  }
  return text;
}

/** Clave de un dominio de la wiki: el `title` del infobox o, si no hay, el nombre corto de la página. */
export function wikiDomainKey(
  pageTitle: string,
  infobox: Record<string, string> | null,
): string {
  const title = infobox?.title?.trim();
  if (title) return normalizeName(cleanWikiText(title));
  return normalizeName(stripTrailingParenthesis(domainShortName(pageTitle)));
}

/**
 * Índice clave de dominio -> ubicaciones (mundo y zona) a partir del `Domain Infobox` de cada página.
 * Ignora las páginas sin infobox o sin `world`/`area`, y no repite pares mundo+zona.
 * El sufijo de desambiguación ` (Location)` de la zona se quita; otros paréntesis se conservan.
 */
export function buildDomainLocationIndex(
  pages: Map<string, string>,
): Map<string, WikiLocation[]> {
  const index = new Map<string, WikiLocation[]>();
  for (const [title, wikitext] of pages) {
    const infobox = parseInfobox(wikitext, 'Domain Infobox');
    if (!infobox) continue;
    const world = cleanWikiText(infobox.world ?? '');
    const area = cleanWikiText(infobox.area ?? '').replace(/\s*\(Location\)$/i, '');
    if (!world || !area) continue;
    const key = wikiDomainKey(title, infobox);
    const list = index.get(key) ?? [];
    if (!list.some((loc) => loc.world === world && loc.area === area)) {
      list.push({ world, area });
    }
    index.set(key, list);
  }
  return index;
}

/**
 * Índice nombre normalizado de enemigo -> archivo de imagen del `Enemy Infobox`.
 * Si el título termina en paréntesis también se indexa sin él, sin pisar una clave exacta.
 */
export function buildEnemyImageIndex(pages: Map<string, string>): Map<string, string> {
  const index = new Map<string, string>();
  const images = new Map<string, string>();
  for (const [title, wikitext] of pages) {
    const image = parseInfobox(wikitext, 'Enemy Infobox')?.image?.trim();
    if (image) images.set(title, image);
  }
  for (const [title, image] of images) {
    index.set(normalizeName(title), image);
  }
  for (const [title, image] of images) {
    if (!title.trim().endsWith(')')) continue;
    const short = normalizeName(stripTrailingParenthesis(title));
    if (short && !index.has(short)) index.set(short, image);
  }
  return index;
}

/** Clave de un archivo de la wiki: sin guiones bajos, espacios colapsados y primera letra en mayúscula. */
export function wikiFileKey(name: string): string {
  const text = name.replace(/^(File|Archivo):/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Inserta `/scale-to-width-down/<width>` justo después de `/revision/latest`, conservando la query.
 * Si la URL no trae `/revision/latest` o ya está achicada, se devuelve igual.
 */
export function scaledImageUrl(url: string, width = 256): string {
  const marker = '/revision/latest';
  const index = url.indexOf(marker);
  if (index === -1) return url;
  const after = url.slice(index + marker.length);
  if (after.startsWith('/scale-to-width-down/')) return url;
  return `${url.slice(0, index + marker.length)}/scale-to-width-down/${width}${after}`;
}

/** Quita las etiquetas del juego de un texto del TextMap. */
export function cleanGameText(value: string): string {
  return stripTags(value);
}

/**
 * Mapa nombre EN normalizado -> nombre ES. Si un mismo EN tiene dos ES distintos es ambiguo y se descarta.
 */
export function buildTranslationMap(pairs: NamePair[]): Map<string, string> {
  const map = new Map<string, string>();
  const ambiguous = new Set<string>();
  for (const { en, es } of pairs) {
    const key = normalizeName(en);
    const value = es.trim();
    if (!key || !value) continue;
    const previous = map.get(key);
    if (previous !== undefined && previous !== value) ambiguous.add(key);
    else map.set(key, value);
  }
  for (const key of ambiguous) map.delete(key);
  return map;
}

/** Traduce un mundo o zona; prueba también sin el sufijo ` (Location)` / ` (Area)`. Si no hay, deja el inglés. */
export function translatePlace(name: string, map: Map<string, string>): string {
  const direct = map.get(normalizeName(name));
  if (direct) return direct;
  const base = name.replace(/\s*\((Location|Area)\)$/i, '');
  if (base !== name) {
    const translated = map.get(normalizeName(base));
    if (translated) return translated;
  }
  return name;
}

/**
 * Hashes (como string) de WorldName (WorldDataConfig.json) y PlaneName (MazePlane.json).
 * Descarta filas sin hash.
 */
export function collectPlaceNameHashes(worldRows: unknown, planeRows: unknown): string[] {
  const hashes = new Set<string>();
  const add = (hash: unknown) => {
    if (typeof hash === 'string' && /^-?\d+$/.test(hash)) hashes.add(hash);
  };
  if (Array.isArray(worldRows)) {
    for (const row of worldRows as (DimbreathWorldRow | null)[]) add(row?.WorldName?.Hash);
  }
  if (Array.isArray(planeRows)) {
    for (const row of planeRows as (DimbreathPlaneRow | null)[]) add(row?.PlaneName?.Hash);
  }
  return [...hashes];
}

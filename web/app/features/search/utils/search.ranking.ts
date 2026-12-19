import { normalize } from "../../../core/utils/facets";
import type {
  SearchEntry,
  SearchGroups,
  SearchHit,
} from "../interfaces/search.interface";

const EXACT = 0;
const PREFIX = 1;
const WORD_START = 2;
const CONTAINS = 3;
/** Coincidencia por elemento o vía (`keywords`), siempre después de las de nombre. */
const META = 4;

const MULTI_SPACE = /\s+/g;
const collator = new Intl.Collator("es");

/** Caracteres tras los que empieza una palabra (además del inicio del nombre). */
const SEPARATORS = new Set([
  " ", "-", "'", "’", "‘", "(", ")", "[", "]", '"', "“", "”", "«", "»", ",", ".", ":", ";", "/", "·", "—", "–",
]);

interface Match {
  entry: SearchEntry;
  rank: number;
  /** Rango [start, end) sobre el nombre normalizado. */
  start: number;
  end: number;
}

/**
 * Mejor coincidencia de `q` en el nombre normalizado; si el nombre no coincide, prueba el
 * elemento y la vía (solo como prefijo de palabra, para no meter ruido). Null si nada coincide.
 */
function match(entry: SearchEntry, q: string): Match | null {
  const text = entry.normalized;
  let index = text.indexOf(q);
  if (index === -1) {
    const words = entry.keywords;
    if (words.startsWith(q) || words.includes(` ${q}`)) {
      return { entry, rank: META, start: 0, end: 0 };
    }
    return null;
  }

  const end = index + q.length;
  if (text.length === q.length) return { entry, rank: EXACT, start: 0, end };
  if (index === 0) return { entry, rank: PREFIX, start: 0, end };

  // Busca la primera aparición que arranque una palabra; si no hay, cuenta como "contiene".
  const first = index;
  while (index !== -1) {
    if (SEPARATORS.has(text[index - 1])) {
      return { entry, rank: WORD_START, start: index, end: index + q.length };
    }
    index = text.indexOf(q, index + 1);
  }
  return { entry, rank: CONTAINS, start: first, end: first + q.length };
}

function compare(a: Match, b: Match): number {
  return (
    a.rank - b.rank ||
    b.entry.rarity - a.entry.rarity ||
    collator.compare(a.entry.name, b.entry.name) ||
    a.entry.id - b.entry.id
  );
}

/**
 * Convierte un rango sobre el nombre normalizado en uno sobre el nombre original.
 * normalize() quita diacríticos y puede cambiar la longitud del texto, así que se arma
 * un mapa carácter a carácter: cada carácter original aporta normalize(char).length
 * caracteres normalizados.
 */
function toOriginalRange(
  name: string,
  normalized: string,
  start: number,
  end: number,
): [number, number] {
  const originOf: number[] = [];
  for (let i = 0; i < name.length; i++) {
    const length = normalize(name[i]).length;
    for (let k = 0; k < length; k++) originOf.push(i);
  }
  // Si el mapa no coincide (p. ej. por pares sustitutos), se usan los índices tal cual.
  if (originOf.length !== normalized.length || end <= start) {
    return [start, Math.min(end, name.length)];
  }
  return [originOf[start], originOf[end - 1] + 1];
}

function toHit(m: Match): SearchHit {
  if (m.rank === META) {
    return { entry: m.entry, rank: m.rank, ranges: [], matchedOn: "meta" };
  }
  return {
    entry: m.entry,
    rank: m.rank,
    matchedOn: "name",
    ranges: [toOriginalRange(m.entry.name, m.entry.normalized, m.start, m.end)],
  };
}

/**
 * Busca `query` en los nombres (y en el elemento, la vía o la categoría) del índice y agrupa por tipo, ordenado por relevancia.
 * Pensada para correr en cada tecla: las entradas ya traen el nombre normalizado y los
 * rangos originales solo se calculan para los resultados que se muestran.
 */
export function searchEntries(
  entries: readonly SearchEntry[],
  query: string,
  limitPerGroup = 6,
): SearchGroups {
  const q = normalize(query.trim()).replace(MULTI_SPACE, " ");
  if (!q) return { characters: [], lightCones: [], materials: [] };

  const found: Record<SearchEntry["kind"], Match[]> = {
    character: [],
    lightCone: [],
    material: [],
  };
  for (const entry of entries) {
    const m = match(entry, q);
    if (m) found[entry.kind].push(m);
  }

  const top = (matches: Match[]) =>
    matches.sort(compare).slice(0, limitPerGroup).map(toHit);
  return {
    characters: top(found.character),
    lightCones: top(found.lightCone),
    materials: top(found.material),
  };
}

/**
 * Sugerencias para cuando no hay consulta: los 5★ de cada tipo, del id más alto al más bajo.
 * No se presentan como "nuevos" ni "populares": la API no trae ese dato.
 * Se deduplica por nombre (queda el de id más alto) para que los Trazacaminos, que son varios
 * de distinta vía y elemento, no llenen el grupo.
 */
export function suggestions(
  entries: readonly SearchEntry[],
  limit = 6,
): SearchGroups {
  const top = (kind: SearchEntry["kind"]): SearchHit[] => {
    const names = new Set<string>();
    return entries
      .filter((e) => e.kind === kind && e.rarity === 5)
      .sort((a, b) => b.id - a.id)
      .filter((e) => {
        if (names.has(e.name)) return false;
        names.add(e.name);
        return true;
      })
      .slice(0, limit)
      .map((entry) => ({ entry, rank: 0, ranges: [] }));
  };

  // No hay un criterio real para destacar materiales: sin consulta no se sugieren.
  return { characters: top("character"), lightCones: top("lightCone"), materials: [] };
}

/**
 * Lectores puros de MocDataProcessed (LvlUrArti) y de MocStats. No hacen red ni tocan la base:
 * reciben el JSON ya descargado y devuelven filas listas para guardar. Ante una forma
 * inesperada lanzan `SourceShapeError` y el sync responde 502 sin tocar nada.
 */

export const TEAM_GROUPS = ['E0', 'E1_E2', 'E3_E6'] as const;
export type TeamGroup = (typeof TEAM_GROUPS)[number];

/** Mínimo de jugadores o usos para guardar un equipo, un compañero o un promedio (R4). */
export const MIN_USES = 10;

/** La fuente usa 99,99 rondas para decir "sin dato" (R3). */
const NO_DATA_ROUNDS = 99.99;

/** Sufijos de los campos de la fuente para cada grupo de eidolones. */
const TEAM_FIELDS: Record<TeamGroup, { rate: string; rounds: string }> = {
  E0: { rate: 'app_rate', rounds: 'avg_round' },
  E1_E2: { rate: 'app_rate_c1', rounds: 'avg_round_c1' },
  E3_E6: { rate: 'app_rate_c6', rounds: 'avg_round_c6' },
};
const DUO_INFIX: Record<TeamGroup, string> = {
  E0: '',
  E1_E2: 'e1_',
  E3_E6: 'e6_',
};

export class SourceShapeError extends Error {}

export interface ParsedTeam {
  group: TeamGroup;
  /** Los 4 personajes en el orden de la fuente. */
  characters: [number, number, number, number];
  /** Porcentaje de todos los jugadores de la muestra (1.91 = 1,91 %). */
  usage: number;
  avg_rounds: number | null;
}

export interface ParsedPartner {
  character_id: number;
  partner_id: number;
  group: TeamGroup;
  /** Porcentaje de los equipos del personaje en que aparece el compañero. */
  rate: number;
  avg_rounds: number | null;
  uses: number;
}

export interface ParsedPlayStat {
  character_id: number;
  speed: number;
  /** Porcentaje que se suma a la base de 100 % (24.4 = +24,4 %). */
  energy_regen: number;
}

export interface ParsedSnapshotInfo {
  collected_at: string;
  phase_name: string | null;
  phase_start: string | null;
  phase_end: string | null;
}

type Row = Record<string, unknown>;

const isRecord = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function toRows(raw: unknown, nombre: string): Row[] {
  if (!Array.isArray(raw)) {
    throw new SourceShapeError(`${nombre} no es una lista`);
  }
  raw.forEach((row, i) => {
    if (!isRecord(row)) {
      throw new SourceShapeError(`${nombre}: la fila ${i} no es un objeto`);
    }
  });
  return raw as Row[];
}

function rounds(value: number): number | null {
  return value >= NO_DATA_ROUNDS || value <= 0 ? null : value;
}

/** Compara versiones parte por parte como números ("4.10.1" > "4.7.1"). */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Carpetas de versión del dataset, de la más nueva a la más vieja. */
export function parseVersionFolders(raw: unknown): string[] {
  const rows = toRows(raw, 'La lista de carpetas');
  return rows
    .filter(
      (row) =>
        row.type === 'directory' &&
        typeof row.path === 'string' &&
        /^\d+(\.\d+)+$/.test(row.path),
    )
    .map((row) => row.path as string)
    .sort((a, b) => compareVersions(b, a));
}

/**
 * slug de la fuente -> ID del juego (characters.json de MocStats).
 * Los Trazacaminos usan los IDs impares (8001, 8003...), que son los que guardamos; con el
 * mismo slug en varios nombres gana el ID más bajo, así el resultado no depende del orden.
 */
export function parseCharacterIds(raw: unknown): Map<string, number> {
  if (!isRecord(raw)) {
    throw new SourceShapeError('characters.json no es un objeto');
  }
  const ids = new Map<string, number>();
  for (const [name, entry] of Object.entries(raw)) {
    if (!isRecord(entry)) {
      throw new SourceShapeError(`characters.json: "${name}" no es un objeto`);
    }
    const { slug, id: rawId } = entry;
    if (typeof slug !== 'string' || !slug) continue;
    if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) continue;
    const id = Number(rawId);
    if (!Number.isSafeInteger(id) || id > 2147483647) continue;
    if (id >= 8000 && id % 2 === 0) continue;
    const previous = ids.get(slug);
    if (previous === undefined || id < previous) ids.set(slug, id);
  }
  if (ids.size === 0) {
    throw new SourceShapeError('characters.json no trae personajes válidos');
  }
  return ids;
}

/** Jugadores de la muestra: el total de la entrada "12" de demographic.json. */
export function parsePlayers(raw: unknown): number {
  const entry = isRecord(raw) ? raw['12'] : undefined;
  const total = isRecord(entry) ? entry.total : undefined;
  if (!isNumber(total) || !Number.isInteger(total) || total <= 0) {
    throw new SourceShapeError(
      'demographic.json no trae el total de jugadores',
    );
  }
  return total;
}

function toIsoDate(value: unknown, campo: string): string {
  const match =
    typeof value === 'string'
      ? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)
      : null;
  if (match) {
    const [, d, m, y] = match;
    const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (
      date.getUTCFullYear() === Number(y) &&
      date.getUTCMonth() === Number(m) - 1 &&
      date.getUTCDate() === Number(d)
    ) {
      return `${y}-${m}-${d}`;
    }
  }
  throw new SourceShapeError(`config.json: fecha inválida en ${campo}`);
}

/** Fecha de recolección y fase de la Memoria del Caos de una versión (config.json de MocStats). */
export function parseSnapshotInfo(
  raw: unknown,
  version: string,
): ParsedSnapshotInfo {
  const entry = isRecord(raw) ? raw[version] : undefined;
  if (!isRecord(entry)) {
    throw new SourceShapeError(`config.json no trae la versión ${version}`);
  }
  const collected_at = toIsoDate(entry.collect_date, `${version}.collect_date`);
  const moc = entry.moc;
  if (moc === null || moc === undefined) {
    return {
      collected_at,
      phase_name: null,
      phase_start: null,
      phase_end: null,
    };
  }
  if (!isRecord(moc) || typeof moc.name !== 'string') {
    throw new SourceShapeError(
      `config.json: la fase de ${version} es inválida`,
    );
  }
  return {
    collected_at,
    phase_name: moc.name,
    phase_start: toIsoDate(moc.start, `${version}.moc.start`),
    phase_end: toIsoDate(moc.end, `${version}.moc.end`),
  };
}

/** Elige entre dos equipos iguales: más uso, después menos rondas, después el primero de la fuente. */
function betterTeam(candidate: ParsedTeam, current: ParsedTeam): boolean {
  if (candidate.usage !== current.usage) return candidate.usage > current.usage;
  const a = candidate.avg_rounds ?? Infinity;
  const b = current.avg_rounds ?? Infinity;
  return a < b;
}

/** Equipos de top_combined.json: una fila de la fuente da hasta un equipo por grupo. */
export function parseTeams(
  raw: unknown,
  ids: Map<string, number>,
  players: number,
): {
  teams: ParsedTeam[];
  unknownSlugs: string[];
  duplicates: number;
} {
  const rows = toRows(raw, 'top_combined.json');
  const unknown = new Set<string>();
  const byKey = new Map<string, ParsedTeam>();
  let duplicates = 0;

  rows.forEach((row, i) => {
    const slugs = [row.char_one, row.char_two, row.char_three, row.char_four];
    if (!slugs.every((s): s is string => typeof s === 'string' && s !== '')) {
      throw new SourceShapeError(
        `top_combined.json: la fila ${i} no trae los 4 personajes`,
      );
    }
    for (const group of TEAM_GROUPS) {
      const { rate, rounds: roundsField } = TEAM_FIELDS[group];
      if (!isNumber(row[rate]) || !isNumber(row[roundsField])) {
        throw new SourceShapeError(
          `top_combined.json: la fila ${i} no trae ${rate} o ${roundsField}`,
        );
      }
    }

    const characters = slugs.map((slug) => ids.get(slug));
    const missing = slugs.filter((_, k) => characters[k] === undefined);
    if (missing.length) {
      missing.forEach((slug) => unknown.add(slug));
      return;
    }
    const members = characters as number[];
    // Un equipo con un personaje repetido no es válido.
    if (new Set(members).size !== 4) return;

    for (const group of TEAM_GROUPS) {
      const { rate, rounds: roundsField } = TEAM_FIELDS[group];
      const usage = row[rate] as number;
      if (Math.round((usage * players) / 100) < MIN_USES) continue;

      const team: ParsedTeam = {
        group,
        characters: members as ParsedTeam['characters'],
        usage,
        avg_rounds: rounds(row[roundsField] as number),
      };
      const key = `${group}:${[...members].sort((a, b) => a - b).join('-')}`;
      const current = byKey.get(key);
      if (!current) {
        byKey.set(key, team);
        continue;
      }
      duplicates++;
      if (betterTeam(team, current)) byKey.set(key, team);
    }
  });

  return { teams: [...byKey.values()], unknownSlugs: [...unknown], duplicates };
}

function parsePercent(value: unknown, campo: string): number {
  const match =
    typeof value === 'string' ? /^(\d+(?:\.\d+)?)%$/.exec(value) : null;
  if (!match) {
    throw new SourceShapeError(`duo_usages.json: ${campo} no es un porcentaje`);
  }
  return Number(match[1]);
}

/** Compañeros de duo_usages.json: por personaje, hasta 30 compañeros en cada grupo. */
export function parseDuos(
  raw: unknown,
  ids: Map<string, number>,
): { partners: ParsedPartner[]; unknownSlugs: string[] } {
  const rows = toRows(raw, 'duo_usages.json');
  const unknown = new Set<string>();
  const byKey = new Map<string, ParsedPartner>();

  rows.forEach((row, i) => {
    if (typeof row.char !== 'string' || !row.char) {
      throw new SourceShapeError(
        `duo_usages.json: la fila ${i} no trae "char"`,
      );
    }
    const characterId = ids.get(row.char);

    for (const key of Object.keys(row)) {
      const slot = /^char_(\d+)$/.exec(key)?.[1];
      if (slot === undefined) continue;
      const partnerSlug = row[key];
      if (typeof partnerSlug !== 'string') {
        throw new SourceShapeError(
          `duo_usages.json: ${row.char}.${key} no es texto`,
        );
      }
      if (partnerSlug === '-') continue;

      const fields = TEAM_GROUPS.map((group) => {
        const infix = DUO_INFIX[group];
        const rate = row[`app_rate_${infix}${slot}`];
        const avg = row[`avg_round_${infix}${slot}`];
        const uses = row[`app_flat_${infix}${slot}`];
        const label = `${row.char}.${key}`;
        if (
          !isNumber(avg) ||
          !isNumber(uses) ||
          !Number.isInteger(uses) ||
          uses < 0
        ) {
          throw new SourceShapeError(
            `duo_usages.json: ${label} no trae rondas o usos válidos (${group})`,
          );
        }
        return {
          group,
          rate: parsePercent(rate, `${label} (${group})`),
          avg,
          uses,
        };
      });

      const partnerId = ids.get(partnerSlug);
      if (characterId === undefined) unknown.add(row.char);
      if (partnerId === undefined) unknown.add(partnerSlug);
      if (
        characterId === undefined ||
        partnerId === undefined ||
        characterId === partnerId
      ) {
        continue;
      }

      for (const { group, rate, avg, uses } of fields) {
        if (uses < MIN_USES) continue;
        const partner: ParsedPartner = {
          character_id: characterId,
          partner_id: partnerId,
          group,
          rate,
          avg_rounds: rounds(avg),
          uses,
        };
        const mapKey = `${characterId}:${partnerId}:${group}`;
        const current = byKey.get(mapKey);
        if (!current || partner.uses > current.uses) byKey.set(mapKey, partner);
      }
    }
  });

  return { partners: [...byKey.values()], unknownSlugs: [...unknown] };
}

/**
 * Velocidad y recuperación de energía habituales (builds.json). Solo la fila total
 * (`special_role` vacío o "ALL"); velocidad 0 es "sin dato" y se pide una muestra mínima.
 */
export function parsePlayStats(
  raw: unknown,
  ids: Map<string, number>,
): ParsedPlayStat[] {
  const rows = toRows(raw, 'builds.json');
  const best = new Map<
    number,
    ParsedPlayStat & { sample: number; all: boolean }
  >();

  rows.forEach((row, i) => {
    if (
      typeof row.char !== 'string' ||
      typeof row.special_role !== 'string' ||
      !isNumber(row.speed) ||
      !isNumber(row.energy_regen) ||
      !isNumber(row.sample_size_players_moc)
    ) {
      throw new SourceShapeError(
        `builds.json: la fila ${i} no trae char, special_role, speed, energy_regen o sample_size_players_moc`,
      );
    }
    if (row.special_role !== '' && row.special_role !== 'ALL') return;
    const characterId = ids.get(row.char);
    if (characterId === undefined) return;
    if (!(row.speed > 0) || row.sample_size_players_moc < MIN_USES) return;

    const candidate = {
      character_id: characterId,
      speed: row.speed,
      energy_regen: row.energy_regen,
      sample: row.sample_size_players_moc,
      all: row.special_role === 'ALL',
    };
    const current = best.get(characterId);
    if (
      !current ||
      candidate.sample > current.sample ||
      (candidate.sample === current.sample && candidate.all && !current.all)
    ) {
      best.set(characterId, candidate);
    }
  });

  return [...best.values()].map(({ character_id, speed, energy_regen }) => ({
    character_id,
    speed,
    energy_regen,
  }));
}

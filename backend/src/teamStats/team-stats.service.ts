import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { toStarRailResUrl } from '../common/star-rail-res.js';
import { Character } from '../entities/character.entity.js';
import { CharacterPartner } from './entities/character-partner.entity.js';
import { CharacterPlayStat } from './entities/character-play-stat.entity.js';
import { TeamStatSnapshot } from './entities/team-stat-snapshot.entity.js';
import { TeamUsage } from './entities/team-usage.entity.js';
import {
  SourceShapeError,
  TEAM_GROUPS,
  type TeamGroup,
  compareVersions,
  parseCharacterIds,
  parseDuos,
  parsePlayStats,
  parsePlayers,
  parseSnapshotInfo,
  parseTeams,
  parseVersionFolders,
} from './utils/team-stats-parsers.js';
import {
  MAX_PARTNERS_PER_GROUP,
  MAX_TEAMS_PER_GROUP,
  sortPartners,
  sortTeams,
} from './utils/team-stats-order.js';

export const HF_API_TREE_URL =
  'https://huggingface.co/api/datasets/LvlUrArti/MocDataProcessed/tree/main';
export const HF_FILES_URL =
  'https://huggingface.co/datasets/LvlUrArti/MocDataProcessed/resolve/main';
export const MOCSTATS_DATA_URL =
  'https://raw.githubusercontent.com/LvlUrArti/MocStats/HEAD/data';

/** Tiempo máximo por descarga y tope de tamaño (el archivo más grande, builds.json, pesa ~2 MB). */
export const DOWNLOAD_TIMEOUT_MS = 30_000;
export const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;
/** Cuántas carpetas de versión se prueban, de la más nueva a la más vieja, buscando una con datos de la MoC. */
const MAX_VERSION_CANDIDATES = 8;
/** Clave del candado asesor que serializa dos sync simultáneos. */
export const SYNC_LOCK_KEY = 1_400_014;
const INSERT_CHUNK = 1000;
/**
 * Con menos filas la fuente se toma por incompleta y no se reemplaza nada. Es menos de la mitad de
 * lo mínimo que trajo el formato actual, que existe desde la 4.6.2 (432 equipos, 1219 compañeros, 63 promedios).
 */
export const MIN_IMPORT = { teams: 150, partners: 400, playStats: 30 };

const NOT_FOUND = Symbol('not-found');

const bad = (message: string) =>
  new HttpException(message, HttpStatus.BAD_GATEWAY);

@Injectable()
export class TeamStatsService {
  private readonly logger = new Logger(TeamStatsService.name);
  /** Pisos de `MIN_IMPORT`; los tests los bajan para usar recortes chicos. */
  minimums = MIN_IMPORT;

  constructor(
    @InjectRepository(Character)
    private readonly characterRepo: Repository<Character>,
    @InjectRepository(TeamStatSnapshot)
    private readonly snapshotRepo: Repository<TeamStatSnapshot>,
    @InjectRepository(TeamUsage)
    private readonly usageRepo: Repository<TeamUsage>,
    @InjectRepository(CharacterPartner)
    private readonly partnerRepo: Repository<CharacterPartner>,
    @InjectRepository(CharacterPlayStat)
    private readonly playStatRepo: Repository<CharacterPlayStat>,
    private readonly dataSource: DataSource,
  ) {}

  /** Descarga un JSON con tiempo y tamaño acotados. Todo fallo es un 502 que nombra el archivo. */
  private async download(
    url: string,
    nombre: string,
    allowMissing = false,
  ): Promise<unknown> {
    let res: Response;
    try {
      res = await fetch(url, {
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
        redirect: 'follow',
        headers: { accept: 'application/json' },
      });
    } catch (error) {
      const motivo = error instanceof Error ? error.message : String(error);
      throw bad(`No se pudo descargar ${nombre} de la fuente: ${motivo}`);
    }
    if (allowMissing && res.status === 404) {
      await res.body?.cancel().catch(() => undefined);
      return NOT_FOUND;
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      throw bad(
        `No se pudo descargar ${nombre} de la fuente: respondió ${res.status}`,
      );
    }

    const declared = Number(res.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > MAX_DOWNLOAD_BYTES) {
      await res.body?.cancel().catch(() => undefined);
      throw bad(`${nombre} pesa más de lo esperado (${declared} bytes)`);
    }

    let text: string;
    try {
      text = await this.readLimited(res, nombre);
    } catch (error) {
      if (error instanceof HttpException) throw error;
      const motivo = error instanceof Error ? error.message : String(error);
      throw bad(`No se pudo leer ${nombre} de la fuente: ${motivo}`);
    }
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw bad(`${nombre} no es un JSON válido`);
    }
  }

  private async readLimited(res: Response, nombre: string): Promise<string> {
    if (!res.body) return '';
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_DOWNLOAD_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw bad(`${nombre} pesa más de lo esperado`);
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString('utf8');
  }

  /** Corre un lector puro y convierte su error de forma en un 502 que nombra el archivo. */
  private parse<T>(nombre: string, work: () => T): T {
    try {
      return work();
    } catch (error) {
      if (error instanceof SourceShapeError) {
        throw bad(`${nombre} no tiene la forma esperada: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Importa la recolección más nueva de la Memoria del Caos y reemplaza las cuatro tablas en una
   * sola transacción. Todo se descarga y valida antes de abrirla: ante cualquier falla (502) los
   * datos guardados quedan intactos.
   * Dos sync a la vez no se mezclan: la transacción empieza tomando `pg_advisory_xact_lock`, así
   * que el segundo espera a que el primero confirme y recién entonces borra y reinserta.
   */
  async sync() {
    const tree = await this.download(
      HF_API_TREE_URL,
      'la lista de carpetas de MocDataProcessed',
    );
    const versions = this.parse('La lista de carpetas', () =>
      parseVersionFolders(tree),
    ).slice(0, MAX_VERSION_CANDIDATES);

    let version: string | null = null;
    let teamsRaw: unknown;
    for (const candidate of versions) {
      const raw = await this.download(
        `${HF_FILES_URL}/${candidate}/moc/comps/top_combined.json`,
        `${candidate}/moc/comps/top_combined.json`,
        true,
      );
      if (raw === NOT_FOUND) continue;
      version = candidate;
      teamsRaw = raw;
      break;
    }
    if (!version) {
      throw bad(
        'No hay ninguna recolección con datos de la Memoria del Caos en la fuente (top_combined.json)',
      );
    }

    // Si la fuente retira la última recolección, no se vuelve a una más vieja.
    const stored = await this.snapshotRepo.findOne({ where: { id: 1 } });
    if (stored && compareVersions(version, stored.version) < 0) {
      throw bad(
        `La fuente solo ofrece la recolección ${version}, más vieja que la guardada (${stored.version}); se conservan los datos anteriores`,
      );
    }

    const base = `${HF_FILES_URL}/${version}`;
    const [duosRaw, demographicRaw, buildsRaw, charactersRaw, configRaw] =
      await Promise.all([
        this.download(`${base}/moc/chars/duo_usages.json`, 'duo_usages.json'),
        this.download(`${base}/moc/chars/demographic.json`, 'demographic.json'),
        this.download(`${base}/builds.json`, 'builds.json'),
        this.download(
          `${MOCSTATS_DATA_URL}/characters.json`,
          'characters.json',
        ),
        this.download(
          `${MOCSTATS_DATA_URL}/versions/config.json`,
          'config.json',
        ),
      ]);

    const sourceIds = this.parse('characters.json', () =>
      parseCharacterIds(charactersRaw),
    );
    const players = this.parse('demographic.json', () =>
      parsePlayers(demographicRaw),
    );
    const info = this.parse('config.json', () =>
      parseSnapshotInfo(configRaw, version),
    );

    // Una sola consulta con los personajes de la base; el resto se omite (R2).
    const known = new Set(
      (await this.characterRepo.find({ select: { id: true } })).map(
        (c) => c.id,
      ),
    );
    const ids = new Map([...sourceIds].filter(([, id]) => known.has(id)));

    const parsedTeams = this.parse('top_combined.json', () =>
      parseTeams(teamsRaw, ids, players),
    );
    const parsedDuos = this.parse('duo_usages.json', () =>
      parseDuos(duosRaw, ids),
    );
    const playStats = this.parse('builds.json', () =>
      parsePlayStats(buildsRaw, ids),
    );
    const { teams } = parsedTeams;
    const { partners } = parsedDuos;

    const unknownSlugs = [
      ...new Set([...parsedTeams.unknownSlugs, ...parsedDuos.unknownSlugs]),
    ].sort();
    if (unknownSlugs.length) {
      this.logger.warn(
        `Se omitieron equipos y compañeros con personajes que no existen en la base o no tienen ID en la fuente: ${unknownSlugs.join(', ')}`,
      );
    }
    if (parsedTeams.duplicates) {
      this.logger.warn(
        `Se unificaron ${parsedTeams.duplicates} equipos repetidos en otro orden`,
      );
    }
    const scarce = [
      { nombre: 'equipos', count: teams.length, min: this.minimums.teams },
      {
        nombre: 'compañeros',
        count: partners.length,
        min: this.minimums.partners,
      },
      {
        nombre: 'promedios',
        count: playStats.length,
        min: this.minimums.playStats,
      },
    ].filter(({ count, min }) => count < min);
    if (scarce.length) {
      const detalle = scarce
        .map(({ nombre, count, min }) => `${count} ${nombre} (mínimo ${min})`)
        .join(', ');
      throw bad(
        `La recolección ${version} parece incompleta: ${detalle}; se conservan los datos anteriores`,
      );
    }

    // La fuente rellena con ceros lo que no pudo calcular: un grupo vacío no es un dato.
    const emptyGroups = TEAM_GROUPS.filter(
      (group) =>
        !teams.some((t) => t.group === group) ||
        !partners.some((p) => p.group === group),
    );
    if (emptyGroups.length) {
      throw bad(
        `La recolección ${version} parece incompleta: sin equipos o compañeros en ${emptyGroups.join(', ')}; se conservan los datos anteriores`,
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock($1)', [SYNC_LOCK_KEY]);
      await manager.query('DELETE FROM team_usages');
      await manager.query('DELETE FROM character_partners');
      await manager.query('DELETE FROM character_play_stats');
      await manager.query('DELETE FROM team_stat_snapshots');

      await manager.insert(TeamStatSnapshot, {
        id: 1,
        version,
        ...info,
        players,
      });
      const usageRows = teams.map((t) => ({
        eidolon_group: t.group,
        character_1_id: t.characters[0],
        character_2_id: t.characters[1],
        character_3_id: t.characters[2],
        character_4_id: t.characters[3],
        usage: t.usage,
        avg_rounds: t.avg_rounds,
      }));
      const partnerRows = partners.map((p) => ({
        character_id: p.character_id,
        partner_id: p.partner_id,
        eidolon_group: p.group,
        rate: p.rate,
        avg_rounds: p.avg_rounds,
        uses: p.uses,
      }));
      for (let i = 0; i < usageRows.length; i += INSERT_CHUNK) {
        await manager.insert(TeamUsage, usageRows.slice(i, i + INSERT_CHUNK));
      }
      for (let i = 0; i < partnerRows.length; i += INSERT_CHUNK) {
        await manager.insert(
          CharacterPartner,
          partnerRows.slice(i, i + INSERT_CHUNK),
        );
      }
      if (playStats.length) {
        await manager.insert(CharacterPlayStat, playStats);
      }
    });

    const by_group = Object.fromEntries(
      TEAM_GROUPS.map((group) => [
        group,
        {
          teams: teams.filter((t) => t.group === group).length,
          partners: partners.filter((p) => p.group === group).length,
        },
      ]),
    );
    this.logger.log(
      `Equipos y sinergias sincronizados (${version}): ${teams.length} equipos, ${partners.length} compañeros, ${playStats.length} promedios`,
    );
    return {
      message: 'Equipos y sinergias sincronizados',
      version,
      collected_at: info.collected_at,
      players,
      teams: teams.length,
      partners: partners.length,
      play_stats: playStats.length,
      by_group,
      skipped: {
        unknown_characters: unknownSlugs,
        duplicate_teams: parsedTeams.duplicates,
      },
    };
  }

  /** Equipos, compañeros y velocidad de un personaje (US-14). */
  async getForCharacter(characterId: number) {
    if (!(await this.characterRepo.exists({ where: { id: characterId } }))) {
      throw new NotFoundException(
        `No se encontró ningún personaje con el ID ${characterId}`,
      );
    }

    // Una consulta por tabla, sin relaciones: no hay producto entre listas.
    const [snapshot, playStat, usages, partners] = await Promise.all([
      this.snapshotRepo.findOne({ where: { id: 1 } }),
      this.playStatRepo.findOne({ where: { character_id: characterId } }),
      this.usageRepo.find({
        where: [
          { character_1_id: characterId },
          { character_2_id: characterId },
          { character_3_id: characterId },
          { character_4_id: characterId },
        ],
      }),
      this.partnerRepo.find({ where: { character_id: characterId } }),
    ]);

    const groups = TEAM_GROUPS.map((group: TeamGroup) => ({
      group,
      teams: sortTeams(usages.filter((u) => u.eidolon_group === group)).slice(
        0,
        MAX_TEAMS_PER_GROUP,
      ),
      partners: sortPartners(
        partners.filter((p) => p.eidolon_group === group),
      ).slice(0, MAX_PARTNERS_PER_GROUP),
    }));

    // Los personajes de todos los equipos y compañeros se piden en una sola consulta.
    const needed = new Set<number>();
    for (const { teams, partners: top } of groups) {
      for (const t of teams) {
        needed.add(t.character_1_id);
        needed.add(t.character_2_id);
        needed.add(t.character_3_id);
        needed.add(t.character_4_id);
      }
      for (const p of top) needed.add(p.partner_id);
    }
    const cards = new Map<number, ReturnType<typeof toCard>>();
    if (needed.size) {
      const rows = await this.characterRepo.find({
        where: { id: In([...needed]) },
        select: {
          id: true,
          name: true,
          rarity: true,
          path: true,
          element: true,
          icon: true,
        },
      });
      for (const row of rows) cards.set(row.id, toCard(row));
    }

    return {
      snapshot: snapshot
        ? {
            version: snapshot.version,
            phase_name: snapshot.phase_name,
            phase_start: snapshot.phase_start,
            phase_end: snapshot.phase_end,
            collected_at: snapshot.collected_at,
            players: snapshot.players,
          }
        : null,
      play_stats: playStat
        ? { speed: playStat.speed, energy_regen: playStat.energy_regen }
        : null,
      groups: groups.map(({ group, teams, partners: top }) => ({
        group,
        teams: teams.flatMap((t) => {
          const characters = [
            t.character_1_id,
            t.character_2_id,
            t.character_3_id,
            t.character_4_id,
          ].map((id) => cards.get(id));
          // Si un personaje desapareció entre las dos consultas, se omite el equipo.
          if (characters.some((c) => !c)) return [];
          return [{ usage: t.usage, avg_rounds: t.avg_rounds, characters }];
        }),
        partners: top.flatMap((p) => {
          const character = cards.get(p.partner_id);
          if (!character) return [];
          return [
            { rate: p.rate, avg_rounds: p.avg_rounds, uses: p.uses, character },
          ];
        }),
      })),
    };
  }
}

function toCard(
  c: Pick<Character, 'id' | 'name' | 'rarity' | 'path' | 'element' | 'icon'>,
) {
  return {
    id: c.id,
    name: c.name,
    rarity: c.rarity,
    path: c.path,
    element: c.element,
    icon: toStarRailResUrl(c.icon),
  };
}

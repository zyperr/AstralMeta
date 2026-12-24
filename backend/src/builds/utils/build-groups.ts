import { BUILD_PRIORITIES, RELIC_SLOTS } from '../builds.constants.js';
import type {
  BuildKind,
  BuildPriority,
  RelicSlot,
} from '../builds.constants.js';
import {
  MAX_LEVEL,
  calculateBonusImpact,
  lightConeStatsAt80,
} from './build-impact.js';
import type {
  BaseStats,
  BonusProperty,
  LightConeBaseStats,
  StatImpact,
} from './build-impact.js';
import { calculateMainStats } from './main-stats.js';
import type {
  MainStatEntry,
  SelectedMainStats,
  SlotOptions,
} from './main-stats.js';

/** Forma mínima de una fila de `character_builds`. */
export interface BuildRow {
  kind: BuildKind;
  item_id: number;
  priority: BuildPriority;
  position: number;
  note: string | null;
  patch: string | null;
}

export interface LightConeSource {
  id: number;
  name: string;
  rarity: number;
  path: string;
  icon: string;
  preview: string;
  portrait: string;
  promotions: unknown;
}

export interface RelicSetSource {
  id: number;
  name: string;
  icon: string;
  desc_two: string;
  desc_four: string | null;
  is_planar: boolean;
  properties_two: BonusProperty[];
  properties_four: BonusProperty[] | null;
}

/** Forma mínima de una fila de `relics` (una pieza de reliquia). */
export interface RelicPieceRow {
  id: number;
  setId: number;
  name: string;
  rarity: number;
  type: string;
  icon: string;
}

/** Pieza de un set para dibujar el diagrama de equipamiento. */
export interface BuildSetPiece {
  slot: RelicSlot;
  name: string;
  icon: string;
  rarity: number;
}

export interface MissingBuildItem {
  kind: BuildKind;
  itemId: number;
}

export interface BuildLightConeEntry {
  priority: BuildPriority;
  position: number;
  note: string | null;
  light_cone: {
    id: number;
    name: string;
    rarity: number;
    path: string;
    icon: string;
    preview: string;
    portrait: string;
    stats_lv80: LightConeBaseStats | null;
  };
}

export interface BuildSetEntry {
  priority: BuildPriority;
  position: number;
  note: string | null;
  set: {
    id: number;
    name: string;
    icon: string;
    desc_two: string;
    desc_four: string | null;
    is_planar: boolean;
    pieces: BuildSetPiece[];
  };
  impact: { two: StatImpact[]; four: StatImpact[] | null };
}

export interface BuildsResult {
  /** Parche en el que se escribieron las recomendaciones; null si no se cargó. */
  patch: string | null;
  basis: {
    level: number;
    character: BaseStats | null;
    light_cone_id: number | null;
    light_cone: LightConeBaseStats | null;
  };
  light_cones: BuildLightConeEntry[];
  relic_sets: BuildSetEntry[];
  planars: BuildSetEntry[];
  /** Estadísticas principales a +15: cabeza y manos automáticas, más las cargadas del personaje. */
  main_stats: MainStatEntry[];
}

export interface GroupBuildsInput {
  rows: BuildRow[];
  lightCones: Map<number, LightConeSource>;
  relicSets: Map<number, RelicSetSource>;
  /** Piezas por id de set; si un set no tiene entrada, `pieces` queda vacío. */
  relicPieces?: Map<number, BuildSetPiece[]>;
  character: { element: string | null; stats: BaseStats | null };
  /** Principales elegidas y opciones por ranura; sin esto `main_stats` queda vacío. */
  mainStats?: { selected: SelectedMainStats; options: SlotOptions };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function roundCharacter(stats: BaseStats | null): BaseStats | null {
  if (!stats) return null;
  return {
    hp: round2(stats.hp),
    atk: round2(stats.atk),
    def: round2(stats.def),
    spd: round2(stats.spd),
  };
}

function roundLightCone(
  stats: LightConeBaseStats | null,
): LightConeBaseStats | null {
  if (!stats) return null;
  return {
    hp: round2(stats.hp),
    atk: round2(stats.atk),
    def: round2(stats.def),
  };
}

const RELIC_SLOT_SET: ReadonlySet<string> = new Set(RELIC_SLOTS);

/**
 * Agrupa las piezas por set: una por ranura (la de mayor rareza; en empate, la de menor id),
 * ordenadas según RELIC_SLOTS. Ignora las filas con una ranura desconocida. Un set incompleto
 * devuelve solo las piezas que hay.
 */
export function groupRelicPieces(
  rows: RelicPieceRow[],
): Map<number, BuildSetPiece[]> {
  const best = new Map<number, Map<RelicSlot, RelicPieceRow>>();

  for (const row of rows) {
    if (!RELIC_SLOT_SET.has(row.type)) continue;
    const slot = row.type as RelicSlot;
    let slots = best.get(row.setId);
    if (!slots) {
      slots = new Map();
      best.set(row.setId, slots);
    }
    const current = slots.get(slot);
    if (
      !current ||
      row.rarity > current.rarity ||
      (row.rarity === current.rarity && row.id < current.id)
    ) {
      slots.set(slot, row);
    }
  }

  const result = new Map<number, BuildSetPiece[]>();
  for (const [setId, slots] of best) {
    const pieces: BuildSetPiece[] = [];
    for (const slot of RELIC_SLOTS) {
      const piece = slots.get(slot);
      if (!piece) continue;
      pieces.push({
        slot,
        name: piece.name,
        icon: piece.icon,
        rarity: piece.rarity,
      });
    }
    result.set(setId, pieces);
  }
  return result;
}

/** Errores (en español) por cada par (kind, itemId) repetido; vacía si está bien. */
export function findDuplicateEntries(
  entries: { kind: BuildKind; itemId: number }[],
): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const { kind, itemId } of entries) {
    const key = `${kind}:${itemId}`;
    if (seen.has(key)) {
      const message = `El ítem ${itemId} (${kind}) aparece más de una vez`;
      if (!errors.includes(message)) errors.push(message);
    }
    seen.add(key);
  }

  return errors;
}

/** Ordena por prioridad (S primero), luego posición y por último id del ítem. No muta la entrada. */
export function sortBuilds<
  T extends Pick<BuildRow, 'priority' | 'position' | 'item_id'>,
>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) =>
      BUILD_PRIORITIES.indexOf(a.priority) -
        BUILD_PRIORITIES.indexOf(b.priority) ||
      a.position - b.position ||
      a.item_id - b.item_id,
  );
}

/**
 * Arma la respuesta de builds de un personaje. El cono "base" para el cálculo es el primer cono
 * recomendado (tras ordenar) que exista. Los ítems que ya no existen se omiten y se devuelven en `missing`.
 */
export function groupBuilds(input: GroupBuildsInput): {
  builds: BuildsResult;
  missing: MissingBuildItem[];
} {
  const { lightCones, relicSets, character } = input;
  const relicPieces = input.relicPieces ?? new Map<number, BuildSetPiece[]>();
  const rows = sortBuilds(input.rows);
  const missing: MissingBuildItem[] = [];

  const coneEntries: {
    row: BuildRow;
    cone: LightConeSource;
    stats: LightConeBaseStats | null;
  }[] = [];
  for (const row of rows.filter((r) => r.kind === 'light_cone')) {
    const cone = lightCones.get(row.item_id);
    if (!cone) {
      missing.push({ kind: row.kind, itemId: row.item_id });
      continue;
    }
    coneEntries.push({ row, cone, stats: lightConeStatsAt80(cone.promotions) });
  }

  const baseCone = coneEntries[0] ?? null;

  const toSetEntry = (row: BuildRow, set: RelicSetSource): BuildSetEntry => {
    const base = {
      characterElement: character.element,
      characterStats: character.stats,
      lightConeStats: baseCone?.stats ?? null,
    };
    return {
      priority: row.priority,
      position: row.position,
      note: row.note,
      set: {
        id: set.id,
        name: set.name,
        icon: set.icon,
        desc_two: set.desc_two,
        desc_four: set.desc_four,
        is_planar: set.is_planar,
        pieces: relicPieces.get(set.id) ?? [],
      },
      impact: {
        two: calculateBonusImpact({ ...base, properties: set.properties_two }),
        four: set.is_planar
          ? null
          : calculateBonusImpact({
              ...base,
              properties: set.properties_four ?? [],
            }),
      },
    };
  };

  const collectSets = (kind: 'relic_set' | 'planar'): BuildSetEntry[] => {
    const entries: BuildSetEntry[] = [];
    for (const row of rows.filter((r) => r.kind === kind)) {
      const set = relicSets.get(row.item_id);
      if (!set) {
        missing.push({ kind: row.kind, itemId: row.item_id });
        continue;
      }
      entries.push(toSetEntry(row, set));
    }
    return entries;
  };

  const builds: BuildsResult = {
    // Todas las filas llevan el mismo parche; si difirieran, manda la primera que lo tenga.
    patch: rows.find((row) => row.patch)?.patch ?? null,
    basis: {
      level: MAX_LEVEL,
      character: roundCharacter(character.stats),
      light_cone_id: baseCone?.cone.id ?? null,
      light_cone: roundLightCone(baseCone?.stats ?? null),
    },
    light_cones: coneEntries.map(({ row, cone, stats }) => ({
      priority: row.priority,
      position: row.position,
      note: row.note,
      light_cone: {
        id: cone.id,
        name: cone.name,
        rarity: cone.rarity,
        path: cone.path,
        icon: cone.icon,
        preview: cone.preview,
        portrait: cone.portrait,
        stats_lv80: roundLightCone(stats),
      },
    })),
    relic_sets: collectSets('relic_set'),
    planars: collectSets('planar'),
    main_stats: input.mainStats
      ? calculateMainStats({
          ...input.mainStats,
          character,
          lightConeStats: baseCone?.stats ?? null,
        })
      : [],
  };

  return { builds, missing };
}

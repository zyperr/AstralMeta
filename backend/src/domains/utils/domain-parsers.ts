import type {
  DimbreathMappingInfoRow,
  DimbreathMonsterConfigRow,
  DimbreathMonsterDropRow,
  DimbreathMonsterTemplateRow,
} from '../../interfaces/api_interfaces/dimbreath.interfaces.js';

export const DOMAIN_TYPES = [
  'CALYX_GOLDEN',
  'CALYX_CRIMSON',
  'ECHO_OF_WAR',
  'STAGNANT_SHADOW',
  'CAVERN',
  'SIMULATED_UNIVERSE',
] as const;
export type DomainType = (typeof DOMAIN_TYPES)[number];

export const FARM_TYPES = ['COCOON', 'COCOON2', 'ELEMENT', 'RELIC'] as const;
export type FarmType = (typeof FARM_TYPES)[number];

export interface WorldLevelItems {
  worldLevel: number;
  itemIds: number[];
}

export interface WorldLevelRange {
  minWorldLevel: number;
  maxWorldLevel: number | null;
}

export interface FarmDomain {
  id: number;
  farmType: FarmType;
  /** Hashes de nombre por WorldLevel ascendente (el primero que resuelva en el TextMap gana). */
  nameHashes: string[];
  descHashes: string[];
  levels: WorldLevelItems[];
  monsterIds: number[];
}

/** Elementos del juego tal como vienen en StanceWeakList y DamageTypeResistance. */
export const ELEMENTS = [
  'Physical',
  'Fire',
  'Ice',
  'Thunder',
  'Wind',
  'Quantum',
  'Imaginary',
] as const;
export type Element = (typeof ELEMENTS)[number];

/** Resistencias por elemento, p. ej. { Ice: 0.2 }. */
export type ElementResistances = Partial<Record<Element, number>>;

/**
 * Rango del enemigo según MonsterTemplateConfig.json (campo Rank):
 * Minion y MinionLv2 -> NORMAL, Elite -> ELITE, LittleBoss -> BOSS, BigBoss -> BIG_BOSS.
 * Cualquier otro valor (o ausente) queda en null.
 */
export const ENEMY_RANK_BY_GAME_RANK: Readonly<Record<string, string>> = {
  Minion: 'NORMAL',
  MinionLv2: 'NORMAL',
  Elite: 'ELITE',
  LittleBoss: 'BOSS',
  BigBoss: 'BIG_BOSS',
};

export interface MonsterIndex {
  templateByMonsterId: Map<number, number>;
  nameHashByTemplate: Map<number, string>;
  /** Hash de MonsterIntroduction (descripción) por plantilla. */
  introHashByTemplate: Map<number, string>;
  /** Debilidades por plantilla (fila canónica); solo plantillas cuya fila trae la lista. */
  weaknessesByTemplate: Map<number, Element[]>;
  /** Resistencias por plantilla (fila canónica); solo plantillas cuya fila trae la lista. */
  resistancesByTemplate: Map<number, ElementResistances>;
}

const isElement = (value: unknown): value is Element =>
  (ELEMENTS as readonly unknown[]).includes(value);

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isFarmType = (value: unknown): value is FarmType =>
  (FARM_TYPES as readonly unknown[]).includes(value);

/**
 * Calcula, por ítem, desde qué nivel de equilibrio lo suelta un dominio y hasta cuál.
 *
 * - `lastWithData` es el WorldLevel más alto con al menos un ítem: los niveles vacíos no cuentan.
 * - `minWorldLevel` es el primer nivel donde aparece el ítem; `maxWorldLevel` el último.
 *   Si el último coincide con `lastWithData`, el ítem sigue disponible: `maxWorldLevel` es null.
 * - Los huecos intermedios (ítem ausente en un nivel y de vuelta en uno posterior) no se
 *   representan: se informa el rango continuo min..max.
 * - La entrada puede venir en cualquier orden. Si ningún nivel tiene datos, devuelve un mapa vacío.
 */
export function collapseWorldLevels(
  levels: WorldLevelItems[],
): Map<number, WorldLevelRange> {
  const withData = levels.filter((level) => level.itemIds.length > 0);
  const result = new Map<number, WorldLevelRange>();
  if (withData.length === 0) return result;

  const lastWithData = Math.max(...withData.map((level) => level.worldLevel));
  const span = new Map<number, { min: number; max: number }>();
  for (const { worldLevel, itemIds } of withData) {
    for (const itemId of itemIds) {
      const current = span.get(itemId);
      if (!current) {
        span.set(itemId, { min: worldLevel, max: worldLevel });
      } else {
        current.min = Math.min(current.min, worldLevel);
        current.max = Math.max(current.max, worldLevel);
      }
    }
  }

  for (const [itemId, { min, max }] of span) {
    result.set(itemId, {
      minWorldLevel: min,
      maxWorldLevel: max === lastWithData ? null : max,
    });
  }
  return result;
}

/**
 * Filtra de MappingInfo.json los dominios de obtención (Type FARM_ENTRANCE y FarmType
 * COCOON, COCOON2, ELEMENT o RELIC) y los agrupa por ID juntando todos sus WorldLevel.
 * Devuelve [] si la entrada no es un array.
 */
export function selectFarmDomains(rows: unknown): FarmDomain[] {
  if (!Array.isArray(rows)) return [];

  const byId = new Map<number, DimbreathMappingInfoRow[]>();
  for (const row of rows as Partial<DimbreathMappingInfoRow>[]) {
    if (!row || !isNumber(row.ID)) continue;
    if (row.Type !== 'FARM_ENTRANCE' || !isFarmType(row.FarmType)) continue;
    const group = byId.get(row.ID) ?? [];
    group.push(row as DimbreathMappingInfoRow);
    byId.set(row.ID, group);
  }

  const domains: FarmDomain[] = [];
  for (const [id, group] of byId) {
    const sorted = [...group].sort(
      (a, b) => (a.WorldLevel ?? 0) - (b.WorldLevel ?? 0),
    );
    const monsterIds = new Set<number>();
    for (const row of sorted) {
      for (const monsterId of row.ShowMonsterList ?? []) {
        if (isNumber(monsterId)) monsterIds.add(monsterId);
      }
    }
    domains.push({
      id,
      farmType: sorted[0].FarmType as FarmType,
      nameHashes: sorted.flatMap((r) => (r.Name?.Hash ? [r.Name.Hash] : [])),
      descHashes: sorted.flatMap((r) => (r.Desc?.Hash ? [r.Desc.Hash] : [])),
      levels: sorted.map((row) => ({
        worldLevel: row.WorldLevel ?? 0,
        itemIds: [
          ...new Set(
            (row.DisplayItemList ?? [])
              .map((entry) => entry?.ItemID)
              .filter(isNumber),
          ),
        ],
      })),
      monsterIds: [...monsterIds],
    });
  }
  return domains;
}

/**
 * Tipo del dominio: COCOON2 -> ECHO_OF_WAR, ELEMENT -> STAGNANT_SHADOW, RELIC -> CAVERN
 * (cavernas de la corrosión) y COCOON -> cáliz
 * carmesí si el nombre contiene "carmes" ("Cáliz (carmesí): ..."), si no cáliz dorado.
 */
export function domainTypeFor(farmType: FarmType, name: string): DomainType {
  if (farmType === 'COCOON2') return 'ECHO_OF_WAR';
  if (farmType === 'ELEMENT') return 'STAGNANT_SHADOW';
  if (farmType === 'RELIC') return 'CAVERN';
  return name.toLowerCase().includes('carmes') ? 'CALYX_CRIMSON' : 'CALYX_GOLDEN';
}

/** Debilidades válidas, en el orden original y sin duplicados. */
function parseWeaknesses(list: unknown): Element[] | null {
  if (!Array.isArray(list)) return null;
  return [...new Set(list.filter(isElement))];
}

/** Resistencias { elemento: valor } de DamageTypeResistance; solo elementos conocidos con valor numérico. */
function parseResistances(list: unknown): ElementResistances | null {
  if (!Array.isArray(list)) return null;
  const result: ElementResistances = {};
  for (const entry of list as Partial<
    NonNullable<DimbreathMonsterConfigRow['DamageTypeResistance']>[number]
  >[]) {
    const value = entry?.Value?.Value;
    if (isElement(entry?.DamageType) && isNumber(value)) {
      result[entry.DamageType] = value;
    }
  }
  return result;
}

/**
 * Índice de MonsterConfig.json: MonsterID -> plantilla, y datos por plantilla.
 * El nombre sale de la fila cuyo MonsterID es la propia plantilla; si no existe, de la
 * primera fila de esa plantilla que tenga nombre.
 * Debilidades, resistencias y descripción VARÍAN entre las filas de una misma plantilla:
 * se toman de la fila canónica (MonsterID === plantilla) y, si no existe, de la primera
 * fila de la plantilla. La descripción cae a la primera fila que la tenga si la elegida no la trae.
 */
export function buildMonsterIndex(rows: unknown): MonsterIndex {
  const index: MonsterIndex = {
    templateByMonsterId: new Map(),
    nameHashByTemplate: new Map(),
    introHashByTemplate: new Map(),
    weaknessesByTemplate: new Map(),
    resistancesByTemplate: new Map(),
  };
  if (!Array.isArray(rows)) return index;

  const valid = (rows as Partial<DimbreathMonsterConfigRow>[]).filter(
    (row): row is DimbreathMonsterConfigRow =>
      !!row && isNumber(row.MonsterID) && isNumber(row.MonsterTemplateID),
  );

  for (const row of valid) {
    index.templateByMonsterId.set(row.MonsterID, row.MonsterTemplateID);
  }
  // Primero la primera fila con nombre de cada plantilla (respaldo)...
  for (const row of valid) {
    const hash = row.MonsterName?.Hash;
    if (hash && !index.nameHashByTemplate.has(row.MonsterTemplateID)) {
      index.nameHashByTemplate.set(row.MonsterTemplateID, hash);
    }
  }
  // ...y la fila canónica (MonsterID === plantilla) tiene prioridad.
  for (const row of valid) {
    const hash = row.MonsterName?.Hash;
    if (hash && row.MonsterID === row.MonsterTemplateID) {
      index.nameHashByTemplate.set(row.MonsterTemplateID, hash);
    }
  }

  // Fila representativa por plantilla: la canónica o, si no hay, la primera.
  const representative = new Map<number, DimbreathMonsterConfigRow>();
  for (const row of valid) {
    const current = representative.get(row.MonsterTemplateID);
    if (!current || (row.MonsterID === row.MonsterTemplateID && current.MonsterID !== current.MonsterTemplateID)) {
      representative.set(row.MonsterTemplateID, row);
    }
  }
  for (const [templateId, row] of representative) {
    const weaknesses = parseWeaknesses(row.StanceWeakList);
    if (weaknesses) index.weaknessesByTemplate.set(templateId, weaknesses);
    const resistances = parseResistances(row.DamageTypeResistance);
    if (resistances) index.resistancesByTemplate.set(templateId, resistances);
    const introHash = row.MonsterIntroduction?.Hash;
    if (introHash) index.introHashByTemplate.set(templateId, introHash);
  }
  // Respaldo de la descripción: primera fila de la plantilla que la tenga.
  for (const row of valid) {
    const hash = row.MonsterIntroduction?.Hash;
    if (hash && !index.introHashByTemplate.has(row.MonsterTemplateID)) {
      index.introHashByTemplate.set(row.MonsterTemplateID, hash);
    }
  }
  return index;
}

/**
 * Rango normalizado por plantilla desde MonsterTemplateConfig.json (ver ENEMY_RANK_BY_GAME_RANK).
 * Solo incluye plantillas con un rango conocido. Devuelve un mapa vacío si la entrada no es un array.
 */
export function buildEnemyRanks(rows: unknown): Map<number, string> {
  const ranks = new Map<number, string>();
  if (!Array.isArray(rows)) return ranks;
  for (const row of rows as Partial<DimbreathMonsterTemplateRow>[]) {
    if (!row || !isNumber(row.MonsterTemplateID) || typeof row.Rank !== 'string') {
      continue;
    }
    const rank = Object.hasOwn(ENEMY_RANK_BY_GAME_RANK, row.Rank)
      ? ENEMY_RANK_BY_GAME_RANK[row.Rank]
      : undefined;
    if (rank) ranks.set(row.MonsterTemplateID, rank);
  }
  return ranks;
}

/** Une por plantilla los ítems de MonsterDrop.json de todos los WorldLevel. */
export function collectEnemyDrops(rows: unknown): Map<number, Set<number>> {
  const drops = new Map<number, Set<number>>();
  if (!Array.isArray(rows)) return drops;

  for (const row of rows as Partial<DimbreathMonsterDropRow>[]) {
    if (!row || !isNumber(row.MonsterTemplateID)) continue;
    const items = drops.get(row.MonsterTemplateID) ?? new Set<number>();
    for (const entry of row.DisplayItemList ?? []) {
      if (isNumber(entry?.ItemID)) items.add(entry.ItemID);
    }
    drops.set(row.MonsterTemplateID, items);
  }
  return drops;
}

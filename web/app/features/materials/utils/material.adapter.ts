import {
  ELEMENT_FROM_API,
  ELEMENT_ORDER,
  type ElementId,
} from "../../../core/utils/game.meta";
import { gameTextToParagraphs } from "../../../core/utils/game-text";
import { one, type SearchParams } from "../../../core/utils/search-params";
import type {
  DomainLocation,
  DomainStage,
  DomainType,
  EnemyRank,
  EnemyResistance,
  Material,
  MaterialApi,
  MaterialDetail,
  MaterialDetailApi,
  MaterialDomain,
  MaterialDomainApi,
  MaterialDomainGroup,
  MaterialEnemy,
  MaterialEnemyApi,
  MaterialFilters,
  MaterialGroup,
  MaterialRarity,
} from "../interfaces/material.interface";
import { DOMAIN_ORDER, ENEMY_RANK_ORDER, GROUP_ORDER, GROUP_SLUG } from "./material.utils";

const isGroup = (value: string | null): value is MaterialGroup =>
  value !== null && (GROUP_ORDER as readonly string[]).includes(value);

const isDomainType = (value: string): value is DomainType =>
  (DOMAIN_ORDER as readonly string[]).includes(value);

const isRarity = (n: number): n is MaterialRarity =>
  Number.isInteger(n) && n >= 1 && n <= 5;

/**
 * Convierte un material tal como lo devuelve el backend en el modelo de la pantalla.
 * Devuelve null si el subtipo no es de progresión o la rareza no está entre 1 y 5.
 */
export function toMaterial(api: MaterialApi): Material | null {
  if (!isGroup(api.subType) || !isRarity(api.rarity)) {
    console.warn(
      `Material omitido (${api.id}): subtipo "${api.subType}", rareza ${api.rarity}`,
    );
    return null;
  }

  return {
    id: api.id,
    name: api.name,
    group: api.subType,
    rarity: api.rarity,
    icon: api.icon,
    comeFrom: api.comeFrom ?? [],
    description: api.description,
  };
}

const isEnemyRank = (value: string | undefined): value is EnemyRank =>
  value !== undefined && (ENEMY_RANK_ORDER as readonly string[]).includes(value);

/** En los cálices el costo de Poder trazacaminos es por oleada. */
const STAMINA_PER_WAVE: readonly DomainType[] = ["CALYX_GOLDEN", "CALYX_CRIMSON"];

const byElementOrder = (a: ElementId, b: ElementId) =>
  ELEMENT_ORDER.indexOf(a) - ELEMENT_ORDER.indexOf(b);

function toElement(apiName: string, context: string): ElementId | null {
  const element = ELEMENT_FROM_API[apiName];
  if (!element) console.warn(`Elemento omitido (${context}): "${apiName}" desconocido`);
  return element ?? null;
}

/** Ordena por dificultad y marca en cuáles cae este material según su rango de Equilibrio. */
function toStages(api: MaterialDomainApi): DomainStage[] {
  const { minWorldLevel, maxWorldLevel } = api;
  return [...(api.stages ?? [])]
    .sort((a, b) => a.difficulty - b.difficulty)
    .map(({ difficulty, worldLevel, enemyLevel, staminaCost }) => ({
      difficulty,
      worldLevel,
      enemyLevel,
      staminaCost,
      dropsMaterial:
        minWorldLevel <= worldLevel && (maxWorldLevel === null || worldLevel <= maxWorldLevel),
    }));
}

function mergeLocations(apis: MaterialDomainApi[]): DomainLocation[] {
  const seen = new Map<string, DomainLocation>();
  for (const api of apis) {
    for (const { world, area } of api.locations ?? []) {
      seen.set(`${world}\u0000${area}`, { world, area });
    }
  }
  return [...seen.values()].sort(
    (a, b) => a.world.localeCompare(b.world, "es") || a.area.localeCompare(b.area, "es"),
  );
}

/** Une los IDs de Dimbreath que comparten nombre (un mismo cáliz aparece con varios IDs). */
function toDomain(type: DomainType, apis: MaterialDomainApi[]): MaterialDomain {
  const sorted = [...apis].sort((a, b) => a.id - b.id);
  const [lowest] = sorted;
  const stages = toStages(lowest);
  const signature = (api: MaterialDomainApi) =>
    JSON.stringify([api.minWorldLevel, api.maxWorldLevel, toStages(api)]);
  const reference = signature(lowest);

  return {
    key: lowest.id,
    ids: sorted.map((api) => api.id),
    name: lowest.name,
    locations: mergeLocations(sorted),
    minWorldLevel: lowest.minWorldLevel,
    maxWorldLevel: lowest.maxWorldLevel,
    stages,
    varies: sorted.some((api) => signature(api) !== reference),
    staminaPerWave: STAMINA_PER_WAVE.includes(type),
  };
}

function toDomainGroups(domains: MaterialDomainApi[]): MaterialDomainGroup[] {
  for (const domain of domains) {
    if (!isDomainType(domain.type)) {
      console.warn(`Dominio omitido (${domain.id}): tipo "${domain.type}" desconocido`);
    }
  }

  return DOMAIN_ORDER.map((type) => {
    const byName = new Map<string, MaterialDomainApi[]>();
    for (const domain of domains.filter((d) => d.type === type)) {
      byName.set(domain.name, [...(byName.get(domain.name) ?? []), domain]);
    }
    return {
      type,
      domains: [...byName.values()]
        .map((group) => toDomain(type, group))
        .sort((a, b) => a.minWorldLevel - b.minWorldLevel || a.key - b.key),
    };
  }).filter((group) => group.domains.length > 0);
}

function toEnemy(api: MaterialEnemyApi): MaterialEnemy {
  let rank: EnemyRank = "NORMAL";
  if (isEnemyRank(api.rank)) rank = api.rank;
  else if (api.rank !== undefined) {
    console.warn(`Enemigo ${api.id}: rango "${api.rank}" desconocido, se usa NORMAL`);
  }

  const context = `enemigo ${api.id}`;
  const weaknesses = (api.weaknesses ?? [])
    .map((name) => toElement(name, context))
    .filter((element): element is ElementId => element !== null)
    .sort(byElementOrder);
  const resistances = Object.entries(api.resistances ?? {})
    .map(([name, value]): EnemyResistance | null => {
      const element = toElement(name, context);
      return element ? { element, value } : null;
    })
    .filter((resistance): resistance is EnemyResistance => resistance !== null)
    .sort((a, b) => byElementOrder(a.element, b.element));

  return {
    id: api.id,
    ids: [api.id],
    name: api.name,
    icon: api.icon ?? null,
    rank,
    weaknesses,
    resistances,
    description: api.description ? gameTextToParagraphs(api.description) : [],
  };
}

/**
 * Dimbreath trae variantes del mismo enemigo con ids distintos. Une las idénticas
 * (mismo nombre, rango, debilidades y resistencias); las de debilidades distintas quedan separadas.
 * Conserva el id más bajo, el primer icono y la primera descripción no vacíos.
 */
function groupEnemies(enemies: MaterialEnemy[]): MaterialEnemy[] {
  const signature = (e: MaterialEnemy) =>
    JSON.stringify([e.name, e.rank, e.weaknesses, e.resistances]);
  const groups = new Map<string, MaterialEnemy[]>();
  for (const enemy of [...enemies].sort((a, b) => a.id - b.id)) {
    const key = signature(enemy);
    groups.set(key, [...(groups.get(key) ?? []), enemy]);
  }
  return [...groups.values()].map(([first, ...rest]) => ({
    ...first,
    ids: [first, ...rest].map((e) => e.id),
    icon: [first, ...rest].find((e) => e.icon)?.icon ?? null,
    description: [first, ...rest].find((e) => e.description.length > 0)?.description ?? [],
  }));
}

/** Igual que toMaterial, más los dominios (agrupados por tipo y por nombre) y los enemigos. */
export function toMaterialDetail(api: MaterialDetailApi): MaterialDetail | null {
  const material = toMaterial(api);
  if (!material) return null;

  return {
    ...material,
    domainGroups: toDomainGroups(api.domains ?? []),
    enemies: groupEnemies((api.enemies ?? []).map(toEnemy)).sort(
        (a, b) =>
          ENEMY_RANK_ORDER.indexOf(a.rank) - ENEMY_RANK_ORDER.indexOf(b.rank) ||
          a.name.localeCompare(b.name, "es"),
      ),
  };
}

export const DEFAULT_FILTERS: MaterialFilters = {
  query: "",
  group: null,
  rarity: null,
};

/** Lee los filtros de la URL (?q=&grupo=&rareza=), ignorando valores inválidos. */
export function parseFilters(params: SearchParams): MaterialFilters {
  const slug = one(params.grupo);
  const rarity = Number(one(params.rareza));
  return {
    query: one(params.q) ?? "",
    group: GROUP_ORDER.find((group) => GROUP_SLUG[group] === slug) ?? null,
    rarity: isRarity(rarity) ? rarity : null,
  };
}

/** Inverso de parseFilters: solo escribe lo que difiere del valor por defecto. */
export function filtersToSearch(filters: MaterialFilters): string {
  const p = new URLSearchParams();
  if (filters.query.trim()) p.set("q", filters.query.trim());
  if (filters.group) p.set("grupo", GROUP_SLUG[filters.group]);
  if (filters.rarity) p.set("rareza", String(filters.rarity));
  const s = p.toString();
  return s ? `?${s}` : "";
}

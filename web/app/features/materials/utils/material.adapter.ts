import {
  ELEMENT_FROM_API,
  ELEMENT_ORDER,
  PATH_FROM_API,
  type ElementId,
  type PathId,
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
  MaterialCharacter,
  MaterialCharacterApi,
  MaterialDetail,
  MaterialDetailApi,
  MaterialDomain,
  MaterialDomainApi,
  MaterialDomainGroup,
  MaterialEnemy,
  MaterialEnemyApi,
  MaterialEnemyForm,
  MaterialFilters,
  MaterialGroup,
  MaterialRarity,
} from "../interfaces/material.interface";
import { groupEnemyForms, sameEnemy } from "./enemy-forms";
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
    simulatedUniverse: api.simulatedUniverse ?? false,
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

/** Enemigos de todos los ids agrupados: sin repetir id (queda el primero), agrupados y ordenados. */
function toDomainEnemies(apis: MaterialDomainApi[]): MaterialEnemy[] {
  const byId = new Map<number, MaterialEnemyApi>();
  for (const api of apis) {
    for (const enemy of api.enemies ?? []) {
      if (!byId.has(enemy.id)) byId.set(enemy.id, enemy);
    }
  }
  return sortEnemies(groupEnemyForms([...byId.values()].map(toEnemy)));
}

/** Número de mundo de "Universo Simulado: Mundo 9"; null si el nombre no lo trae. */
function parseWorld(name: string): number | null {
  const match = /Mundo\s+(\d+)/i.exec(name);
  return match ? parseInt(match[1], 10) : null;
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
    icon: sorted.find((api) => api.icon)?.icon ?? null,
    enemies: toDomainEnemies(sorted),
    world: type === "SIMULATED_UNIVERSE" ? parseWorld(lowest.name) : null,
    droppingEnemies: 0,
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

function toEnemy(api: MaterialEnemyApi): MaterialEnemyForm {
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
    name: api.name,
    icon: api.icon ?? null,
    rank,
    weaknesses,
    resistances,
    description: api.description ? gameTextToParagraphs(api.description) : [],
  };
}

/** Mayor rango primero, luego nombre (es) y, por último, id. */
function sortEnemies(enemies: MaterialEnemy[]): MaterialEnemy[] {
  return [...enemies].sort(
    (a, b) =>
      ENEMY_RANK_ORDER.indexOf(a.rank) - ENEMY_RANK_ORDER.indexOf(b.rank) ||
      a.name.localeCompare(b.name, "es") ||
      a.id - b.id,
  );
}

/**
 * Cruza los enemigos que sueltan el material con los de cada mundo del Universo Simulado: marca en
 * cada enemigo los mundos donde aparece y cuenta cuántos coinciden en cada mundo. No agrega
 * enemigos que solo están en el mundo.
 */
function linkSimulatedWorlds(
  domainGroups: MaterialDomainGroup[],
  enemies: MaterialEnemy[],
): { domainGroups: MaterialDomainGroup[]; enemies: MaterialEnemy[] } {
  const linked = domainGroups.map((group) =>
    group.type !== "SIMULATED_UNIVERSE"
      ? group
      : {
          ...group,
          domains: group.domains.map((domain) =>
            domain.world === null
              ? domain
              : {
                  ...domain,
                  droppingEnemies: enemies.filter((e) =>
                    domain.enemies.some((d) => sameEnemy(e, d)),
                  ).length,
                },
          ),
        },
  );

  const worldDomains = linked
    .flatMap((group) => (group.type === "SIMULATED_UNIVERSE" ? group.domains : []))
    .filter((domain) => domain.world !== null);

  return {
    domainGroups: linked,
    enemies: enemies.map((enemy) => {
      const worlds = worldDomains
        .filter((domain) => domain.enemies.some((d) => sameEnemy(enemy, d)))
        .map((domain) => domain.world as number);
      return { ...enemy, worlds: [...new Set(worlds)].sort((a, b) => a - b) };
    }),
  };
}

const PLAYER_NAME = "{NICKNAME}";

function toCharacter(api: MaterialCharacterApi): MaterialCharacter | null {
  const element = ELEMENT_FROM_API[api.element];
  const path: PathId | undefined = PATH_FROM_API[api.path];
  if (!element || !path || (api.rarity !== 4 && api.rarity !== 5)) {
    console.warn(
      `Personaje omitido (${api.id}): elemento "${api.element}", vía "${api.path}", rareza ${api.rarity}`,
    );
    return null;
  }

  return {
    id: api.id,
    name: api.name.includes(PLAYER_NAME) ? "Trazacaminos" : api.name,
    rarity: api.rarity,
    path,
    element,
    icon: api.icon,
    altIcon: api.alt_icon ?? null,
  };
}

/** Igual que toMaterial, más dominios, enemigos y personajes que lo usan en ascensiones. */
export function toMaterialDetail(api: MaterialDetailApi): MaterialDetail | null {
  const material = toMaterial(api);
  if (!material) return null;

  const characters = (api.characters ?? [])
    .map(toCharacter)
    .filter((character): character is MaterialCharacter => character !== null)
    .sort(
      (a, b) =>
        b.rarity - a.rarity ||
        a.name.localeCompare(b.name, "es") ||
        a.id - b.id,
    );

  return {
    ...material,
    ...linkSimulatedWorlds(
      toDomainGroups(api.domains ?? []),
      sortEnemies(groupEnemyForms((api.enemies ?? []).map(toEnemy))),
    ),
    characters,
  };
}

export const DEFAULT_FILTERS: MaterialFilters = {
  query: "",
  group: null,
  rarity: null,
  simulatedUniverse: false,
};

/** Lee los filtros de la URL (?q=&grupo=&rareza=&universo=simulado), ignorando valores inválidos. */
export function parseFilters(params: SearchParams): MaterialFilters {
  const slug = one(params.grupo);
  const rarity = Number(one(params.rareza));
  return {
    query: one(params.q) ?? "",
    group: GROUP_ORDER.find((group) => GROUP_SLUG[group] === slug) ?? null,
    rarity: isRarity(rarity) ? rarity : null,
    simulatedUniverse: one(params.universo) === "simulado",
  };
}

/** Inverso de parseFilters: solo escribe lo que difiere del valor por defecto. */
export function filtersToSearch(filters: MaterialFilters): string {
  const p = new URLSearchParams();
  if (filters.query.trim()) p.set("q", filters.query.trim());
  if (filters.group) p.set("grupo", GROUP_SLUG[filters.group]);
  if (filters.rarity) p.set("rareza", String(filters.rarity));
  if (filters.simulatedUniverse) p.set("universo", "simulado");
  const s = p.toString();
  return s ? `?${s}` : "";
}

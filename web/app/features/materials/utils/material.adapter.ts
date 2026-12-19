import { one, type SearchParams } from "../../../core/utils/search-params";
import type {
  DomainType,
  Material,
  MaterialApi,
  MaterialDetail,
  MaterialDetailApi,
  MaterialDomainGroup,
  MaterialFilters,
  MaterialGroup,
  MaterialRarity,
} from "../interfaces/material.interface";
import { DOMAIN_ORDER, GROUP_ORDER, GROUP_SLUG } from "./material.utils";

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

/** Igual que toMaterial, más los dominios (agrupados por tipo) y los enemigos. */
export function toMaterialDetail(api: MaterialDetailApi): MaterialDetail | null {
  const material = toMaterial(api);
  if (!material) return null;

  const domains = api.domains ?? [];
  for (const domain of domains) {
    if (!isDomainType(domain.type)) {
      console.warn(`Dominio omitido (${domain.id}): tipo "${domain.type}" desconocido`);
    }
  }

  const domainGroups: MaterialDomainGroup[] = DOMAIN_ORDER.map((type) => ({
    type,
    domains: domains
      .filter((domain) => domain.type === type)
      .map(({ id, name, location, minWorldLevel, maxWorldLevel }) => ({
        id,
        name,
        location,
        minWorldLevel,
        maxWorldLevel,
      }))
      .sort((a, b) => a.minWorldLevel - b.minWorldLevel || a.id - b.id),
  })).filter((group) => group.domains.length > 0);

  return {
    ...material,
    domainGroups,
    enemies: (api.enemies ?? []).map(({ id, name }) => ({ id, name })),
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

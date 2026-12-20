import {
  ELEMENT_FROM_API,
  PATH_FROM_API,
  type ElementId,
  type PathId,
} from "../../../core/utils/game.meta";
import {
  DOMAIN_ORDER,
  domainShortName,
  type DomainType,
} from "../../../core/utils/material.meta";
import type {
  CalculatorCharacter,
  CalculatorCharacterApi,
  DomainLocation,
  ItemDomainSource,
  ItemSourcesApi,
} from "../interfaces/calculator.interface";

const PLAYER_NAME = "{NICKNAME}";

const isDomainType = (value: string): value is DomainType =>
  (DOMAIN_ORDER as readonly string[]).includes(value);

export function toCalculatorCharacter(
  api: CalculatorCharacterApi,
): CalculatorCharacter | null {
  const element: ElementId | undefined = ELEMENT_FROM_API[api.element];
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
    element,
    path,
    icon: api.icon,
  };
}

function mergeLocations(
  existing: DomainLocation[],
  incoming: DomainLocation[],
): DomainLocation[] {
  const seen = new Map<string, DomainLocation>();
  for (const loc of [...existing, ...incoming]) {
    seen.set(`${loc.world}\u0000${loc.area}`, loc);
  }
  return [...seen.values()].sort(
    (a, b) => a.world.localeCompare(b.world, "es") || a.area.localeCompare(b.area, "es"),
  );
}

/**
 * Convierte el mapa de fuentes por ítem del backend, fusionando dominios que comparten
 * tipo y nombre (p. ej. cálices repetidos por región) y ordenando por DOMAIN_ORDER.
 */
export function toItemDomainMap(
  api: ItemSourcesApi | null | undefined,
): Record<number, ItemDomainSource[]> {
  const result: Record<number, ItemDomainSource[]> = {};
  if (!api?.items) return result;

  for (const [key, rawDomains] of Object.entries(api.items)) {
    const itemId = Number(key);
    if (!Number.isInteger(itemId)) continue;

    const byName = new Map<string, ItemDomainSource>();
    for (const raw of rawDomains ?? []) {
      if (!isDomainType(raw.type)) continue;
      const groupKey = `${raw.type}\u0000${raw.name}`;
      const current = byName.get(groupKey);
      if (current) {
        current.domainId = Math.min(current.domainId, raw.id);
        current.locations = mergeLocations(current.locations, raw.locations ?? []);
      } else {
        byName.set(groupKey, {
          domainId: raw.id,
          type: raw.type,
          name: raw.name,
          shortName: domainShortName(raw.name),
          locations: mergeLocations([], raw.locations ?? []),
        });
      }
    }

    const sorted = [...byName.values()].sort(
      (a, b) =>
        DOMAIN_ORDER.indexOf(a.type) - DOMAIN_ORDER.indexOf(b.type) ||
        a.name.localeCompare(b.name, "es") ||
        a.domainId - b.domainId,
    );
    if (sorted.length > 0) result[itemId] = sorted;
  }

  return result;
}

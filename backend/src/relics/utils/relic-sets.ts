import type { ApiRelicSet } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';
import { resolveGender } from '../../common/game-text.js';
import type { RelicSetProperty } from '../relic-set.entity.js';

export interface ParsedRelicSet {
  id: number;
  name: string;
  desc_two: string;
  desc_four: string | null;
  properties_two: RelicSetProperty[];
  properties_four: RelicSetProperty[] | null;
  icon: string;
  is_planar: boolean;
}

/** Deja solo las propiedades con `type` texto y `value` numérico finito. */
function cleanProperties(list: unknown): RelicSetProperty[] {
  if (!Array.isArray(list)) return [];
  const result: RelicSetProperty[] = [];
  for (const prop of list as Partial<RelicSetProperty>[]) {
    if (
      prop &&
      typeof prop.type === 'string' &&
      typeof prop.value === 'number' &&
      Number.isFinite(prop.value)
    ) {
      result.push({ type: prop.type, value: prop.value });
    }
  }
  return result;
}

/**
 * Convierte `relic_sets.json` a filas de `relic_sets`. Los ids que no son
 * enteros se omiten y se devuelven en `skipped`. Un set con una sola
 * descripción es un ornamento planetario (solo bonus de 2 piezas).
 */
export function parseRelicSets(raw: Record<string, ApiRelicSet>): {
  sets: ParsedRelicSet[];
  skipped: string[];
} {
  const sets: ParsedRelicSet[] = [];
  const skipped: string[] = [];

  for (const [key, item] of Object.entries(raw ?? {})) {
    const id = parseInt(String(item?.id ?? key), 10);
    if (!Number.isInteger(id)) {
      skipped.push(key);
      continue;
    }

    const desc = Array.isArray(item.desc) ? item.desc : [];
    const properties = Array.isArray(item.properties) ? item.properties : [];
    const isPlanar = desc.length < 2;

    sets.push({
      id,
      name: resolveGender(item.name ?? ''),
      desc_two: desc[0] ?? '',
      desc_four: isPlanar ? null : (desc[1] ?? null),
      properties_two: cleanProperties(properties[0]),
      properties_four: isPlanar ? null : cleanProperties(properties[1]),
      icon: item.icon ?? '',
      is_planar: isPlanar,
    });
  }

  sets.sort((a, b) => a.id - b.id);
  return { sets, skipped };
}

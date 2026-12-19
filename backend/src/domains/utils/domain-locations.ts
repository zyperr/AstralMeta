import type { DomainLocation } from '../entities/domain-location.entity.js';

export interface LocationView {
  world: string;
  area: string;
}

/** Agrupa filas de `domain_locations` por dominio, ordenadas por mundo y zona. */
export function groupLocationsByDomain(
  rows: Pick<DomainLocation, 'domain_id' | 'world' | 'area'>[],
): Map<number, LocationView[]> {
  const grouped = new Map<number, LocationView[]>();
  for (const row of rows) {
    const list = grouped.get(row.domain_id) ?? [];
    list.push({ world: row.world, area: row.area });
    grouped.set(row.domain_id, list);
  }
  for (const list of grouped.values()) {
    list.sort(
      (a, b) => a.world.localeCompare(b.world, 'es') || a.area.localeCompare(b.area, 'es'),
    );
  }
  return grouped;
}

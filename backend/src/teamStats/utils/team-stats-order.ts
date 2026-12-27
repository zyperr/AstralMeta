import type { CharacterPartner } from '../entities/character-partner.entity.js';
import type { TeamUsage } from '../entities/team-usage.entity.js';

export const MAX_TEAMS_PER_GROUP = 5;
export const MAX_PARTNERS_PER_GROUP = 8;

/** Más uso primero; a igual uso, menos rondas (sin dato al final); el ID desempata. */
export function sortTeams(teams: TeamUsage[]): TeamUsage[] {
  return [...teams].sort(
    (a, b) =>
      b.usage - a.usage ||
      (a.avg_rounds ?? Infinity) - (b.avg_rounds ?? Infinity) ||
      a.id - b.id,
  );
}

/** Más porcentaje de aparición primero; a igual valor, más usos y luego el ID del compañero. */
export function sortPartners(partners: CharacterPartner[]): CharacterPartner[] {
  return [...partners].sort(
    (a, b) => b.rate - a.rate || b.uses - a.uses || a.partner_id - b.partner_id,
  );
}

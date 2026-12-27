import type { ElementId, PathId, Rarity } from "../../../core/utils/game.meta";

/** Identificadores de grupo que publica la API (orden fijo). */
export type TeamGroupId = "E0" | "E1_E2" | "E3_E6";

/**
 * Personaje dentro de un equipo o de la lista de compañeros, tal como lo devuelve la API.
 * Mantener sincronizado con GET /characters/:id/teams (backend/src/teamStats, T3 de la US-14).
 * `path`, `element` e `icon` van igual que en GET /characters.
 */
export interface TeamCharacterApi {
  id: number;
  name: string;
  rarity: number;
  path: string;
  element: string;
  icon: string;
}

export interface TeamUsageApi {
  /** Porcentaje ya multiplicado: 1.91 = 1,91 %. */
  usage: number;
  /** Rondas promedio; null = sin dato. Menos es mejor. */
  avg_rounds: number | null;
  /** Los 4 personajes, en el orden de la fuente. */
  characters: TeamCharacterApi[];
}

export interface PartnerApi {
  /** Porcentaje de los equipos del personaje donde aparece el compañero. */
  rate: number;
  avg_rounds: number | null;
  uses: number;
  character: TeamCharacterApi;
}

export interface TeamGroupApi {
  group: string;
  teams: TeamUsageApi[];
  partners: PartnerApi[];
}

export interface TeamSnapshotApi {
  version: string;
  /** La fase puede faltar en la fuente: los tres campos llegan null juntos. */
  phase_name: string | null;
  /** AAAA-MM-DD. */
  phase_start: string | null;
  phase_end: string | null;
  collected_at: string;
  players: number;
}

export interface CharacterTeamsApi {
  snapshot: TeamSnapshotApi | null;
  play_stats: { speed: number | null; energy_regen: number | null } | null;
  groups: TeamGroupApi[];
}

/** Personaje listo para mostrar. */
export interface TeamMember {
  id: number;
  /** Nombre visible ("Trazacaminos" en lugar del marcador). */
  name: string;
  /** Nombre accesible: suma vía y elemento para distinguir a los Trazacaminos y a las dos Siete de Marzo. */
  label: string;
  rarity: Rarity;
  path: PathId;
  element: ElementId;
  icon: string;
}

export interface TeamEntry {
  usage: number;
  avgRounds: number | null;
  members: TeamMember[];
}

export interface PartnerEntry {
  rate: number;
  avgRounds: number | null;
  uses: number;
  member: TeamMember;
}

export interface TeamGroup {
  id: TeamGroupId;
  teams: TeamEntry[];
  partners: PartnerEntry[];
  hasData: boolean;
}

export interface TeamSnapshot {
  /** Null si la fuente no la informa. */
  phase: { name: string; start: string; end: string } | null;
  collectedAt: string;
  players: number;
}

export interface PlayStats {
  speed: number | null;
  energyRegen: number | null;
}

/** Modelo de pantalla de la sección "Equipos y sinergias". */
export interface CharacterTeams {
  snapshot: TeamSnapshot | null;
  /** null si no hay ningún promedio. */
  playStats: PlayStats | null;
  /** Siempre los tres, en el orden E0, E1_E2, E3_E6. */
  groups: TeamGroup[];
  /** Algún grupo tiene equipos o compañeros (y hay recolección). */
  hasData: boolean;
}

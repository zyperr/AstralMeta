import {
  ELEMENT_FROM_API,
  ELEMENTS,
  PATH_FROM_API,
  PATHS,
  type Rarity,
} from "../../../core/utils/game.meta";
import { displayName } from "../../../core/utils/character-name";
import type {
  CharacterTeams,
  PartnerEntry,
  PlayStats,
  TeamEntry,
  TeamGroup,
  TeamGroupId,
  TeamMember,
  TeamSnapshot,
} from "../interfaces/character-teams.interface";
import { GROUP_ORDER, isIsoDate } from "./character.teams";

const TEAM_SIZE = 4;

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isText = (value: unknown): value is string => typeof value === "string" && value !== "";
const numberOrNull = (value: unknown): number | null => (isNumber(value) ? value : null);
const isRarity = (value: unknown): value is Rarity => value === 3 || value === 4 || value === 5;

/** Forma inesperada: se avisa y el llamador omite la pieza. */
class UnknownShape extends Error {}

function fail(what: string): never {
  throw new UnknownShape(what);
}

function toMember(raw: unknown): TeamMember {
  if (!isRecord(raw)) return fail("personaje");
  const { id, name, rarity, path, element, icon } = raw;
  if (!isNumber(id) || !isText(name) || !isText(icon) || !isRarity(rarity)) return fail("personaje");
  const pathId = typeof path === "string" ? PATH_FROM_API[path] : undefined;
  const elementId = typeof element === "string" ? ELEMENT_FROM_API[element] : undefined;
  if (!pathId || !elementId) return fail(`personaje ${id}: vía "${String(path)}", elemento "${String(element)}"`);
  const shown = displayName(name);
  return {
    id,
    name: shown,
    label: `${shown}, ${PATHS[pathId].label}, ${ELEMENTS[elementId].label}`,
    rarity,
    path: pathId,
    element: elementId,
    icon,
  };
}

function toTeam(raw: unknown): TeamEntry {
  if (!isRecord(raw) || !isNumber(raw.usage) || !Array.isArray(raw.characters)) return fail("equipo");
  if (raw.characters.length !== TEAM_SIZE) return fail("equipo sin 4 personajes");
  return {
    usage: raw.usage,
    avgRounds: numberOrNull(raw.avg_rounds),
    members: raw.characters.map(toMember),
  };
}

function toPartner(raw: unknown): PartnerEntry {
  if (!isRecord(raw) || !isNumber(raw.rate) || !isNumber(raw.uses)) return fail("compañero");
  return {
    rate: raw.rate,
    avgRounds: numberOrNull(raw.avg_rounds),
    uses: raw.uses,
    member: toMember(raw.character),
  };
}

/** Convierte cada pieza; las que no se reconocen se omiten con un aviso, sin tirar el resto. */
function collect<T>(items: unknown, convert: (raw: unknown) => T, where: string): T[] {
  if (!Array.isArray(items)) return fail(`${where}: no es una lista`);
  const result: T[] = [];
  for (const item of items) {
    try {
      result.push(convert(item));
    } catch (error) {
      if (!(error instanceof UnknownShape)) throw error;
      console.warn(`Equipos y sinergias: se omite un elemento de ${where} (${error.message})`);
    }
  }
  return result;
}

function toGroup(id: TeamGroupId, raw: Raw | undefined): TeamGroup {
  const teams = raw ? collect(raw.teams, toTeam, `${id}.teams`) : [];
  const partners = raw ? collect(raw.partners, toPartner, `${id}.partners`) : [];
  return { id, teams, partners, hasData: teams.length > 0 || partners.length > 0 };
}

function toPhase({ phase_name: name, phase_start: start, phase_end: end }: Raw): TeamSnapshot["phase"] {
  if (name === null && start === null && end === null) return null;
  if (!isText(name) || !isIsoDate(start) || !isIsoDate(end)) return fail("fase");
  return { name, start, end };
}

function toSnapshot(raw: unknown): TeamSnapshot | null {
  if (raw === null || raw === undefined) return null;
  if (!isRecord(raw) || !isIsoDate(raw.collected_at) || !isNumber(raw.players)) return fail("snapshot");
  return { phase: toPhase(raw), collectedAt: raw.collected_at, players: raw.players };
}

function toPlayStats(raw: unknown): PlayStats | null {
  if (!isRecord(raw)) return null;
  const speed = numberOrNull(raw.speed);
  const energyRegen = numberOrNull(raw.energy_regen);
  return speed === null && energyRegen === null ? null : { speed, energyRegen };
}

/**
 * Convierte la respuesta de GET /characters/:id/teams en el modelo de la sección.
 * Devuelve null (con aviso) si la forma no se reconoce: la ficha se muestra sin la sección.
 * Un equipo o compañero con vía/elemento desconocidos se omite sin descartar el resto.
 */
export function toCharacterTeams(api: unknown): CharacterTeams | null {
  try {
    if (!isRecord(api) || !Array.isArray(api.groups)) return fail("respuesta");
    const snapshot = toSnapshot(api.snapshot);
    const rawGroups = api.groups.filter(isRecord);
    const groups = GROUP_ORDER.map((id) => toGroup(id, rawGroups.find((g) => g.group === id)));
    return {
      snapshot,
      playStats: toPlayStats(api.play_stats),
      groups,
      hasData: snapshot !== null && groups.some((group) => group.hasData),
    };
  } catch (error) {
    if (!(error instanceof UnknownShape)) throw error;
    console.warn(`Equipos y sinergias: respuesta no reconocida (${error.message})`);
    return null;
  }
}

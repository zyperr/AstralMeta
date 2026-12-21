import {
  CREDIT_ITEM_ID,
  calculateMaterials,
  mergeStacks,
  sortMaterials,
  type ExpTable,
  type CharacterProgress,
  type MaterialItem,
  type MaterialPlan,
  type MaterialStack,
  type MaterialWarning,
} from "../../../core/utils/character-materials";
import {
  DOMAIN_LABEL,
  DOMAIN_ORDER,
  type DomainType,
} from "../../../core/utils/material.meta";
import type {
  DomainFarmGroup,
  ItemDomainSource,
  TeamMember,
} from "../interfaces/calculator.interface";

export const MAX_TEAM_SIZE = 4;

export const TEAM_STORAGE_KEY = "astralmeta:calculadora:equipo";
export const TEAM_STORAGE_VERSION = 1;

/** Lo único que se guarda de cada integrante: su id y el plan (los costos se vuelven a pedir a la API). */
export interface StoredTeamEntry {
  characterId: number;
  plan: MaterialPlan;
}

/** Serializa solo id + plan del equipo (nunca los costos). */
export function serializeTeam(team: readonly TeamMember[]): string {
  return JSON.stringify({
    version: TEAM_STORAGE_VERSION,
    members: team.map((member) => ({
      characterId: member.character.id,
      plan: member.plan,
    })),
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isProgress(value: unknown): value is CharacterProgress {
  if (!isRecord(value)) return false;
  if (typeof value.level !== "number" || !Number.isFinite(value.level)) return false;
  if (typeof value.ascension !== "number" || !Number.isFinite(value.ascension)) return false;
  if (!isRecord(value.skills)) return false;
  return Object.values(value.skills).every(
    (level) => typeof level === "number" && Number.isFinite(level),
  );
}

function isPlan(value: unknown): value is MaterialPlan {
  return (
    isRecord(value) &&
    typeof value.includeTraces === "boolean" &&
    isProgress(value.current) &&
    isProgress(value.target)
  );
}

/**
 * Lee el equipo guardado. Devuelve [] si no hay nada, el JSON está corrupto o la versión no
 * coincide; descarta entradas inválidas y repetidas y recorta a MAX_TEAM_SIZE. Nunca lanza.
 * Solo valida la forma: normalizar el plan es responsabilidad de quien lo usa.
 */
export function parseStoredTeam(raw: string | null): StoredTeamEntry[] {
  if (raw === null) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || data.version !== TEAM_STORAGE_VERSION) return [];
    if (!Array.isArray(data.members)) return [];

    const seen = new Set<number>();
    const entries: StoredTeamEntry[] = [];
    for (const entry of data.members as unknown[]) {
      if (!isRecord(entry)) continue;
      const { characterId, plan } = entry;
      if (
        typeof characterId !== "number" ||
        !Number.isInteger(characterId) ||
        characterId <= 0 ||
        seen.has(characterId) ||
        !isPlan(plan)
      ) {
        continue;
      }
      seen.add(characterId);
      entries.push({ characterId, plan });
      if (entries.length >= MAX_TEAM_SIZE) break;
    }
    return entries;
  } catch {
    return [];
  }
}

export interface MemberWarningSummary {
  characterId: number;
  characterName: string;
  warnings: MaterialWarning[];
}

export interface TeamMaterialsSummary {
  total: MaterialStack[];
  items: Record<number, MaterialItem>;
  creditsTotal: number;
  warnings: MemberWarningSummary[];
}

/**
 * Suma los materiales requeridos de todos los personajes del equipo sin duplicar ítems.
 */
export function combineTeamMaterials(
  members: readonly TeamMember[],
  expTable: ExpTable | null,
): TeamMaterialsSummary {
  const allStacks: MaterialStack[] = [];
  const items: Record<number, MaterialItem> = { ...(expTable?.items ?? {}) };
  const warnings: MemberWarningSummary[] = [];

  for (const member of members) {
    const result = calculateMaterials(member.costs, expTable, member.plan);
    allStacks.push(...result.total);
    Object.assign(items, result.items);
    if (result.warnings.length > 0) {
      warnings.push({
        characterId: member.character.id,
        characterName: member.character.name,
        warnings: result.warnings,
      });
    }
  }

  const merged = mergeStacks(allStacks);
  const total = sortMaterials(merged, items);
  const creditsTotal =
    total.find((stack) => stack.itemId === CREDIT_ITEM_ID)?.quantity ?? 0;

  return { total, items, creditsTotal, warnings };
}

/**
 * Agrupa el listado total de materiales por dominio de farmeo (US-12).
 * Prioriza dominios directos (Cáliz, Sombra estancada, Eco de la guerra); los ítems que
 * solo salen en Universo Simulado o de enemigos/síntesis van en el grupo "Otros".
 */
export function groupMaterialsByDomain(
  total: readonly MaterialStack[],
  items: Record<number, MaterialItem>,
  itemSources: Record<number, ItemDomainSource[]>,
): DomainFarmGroup[] {
  const groups = new Map<
    string,
    {
      type: DomainType | "OTHER";
      typeLabel: string;
      name: string;
      domainId: number | null;
      locations: { world: string; area: string }[];
      stacks: MaterialStack[];
    }
  >();

  for (const stack of total) {
    if (stack.itemId === CREDIT_ITEM_ID) continue;
    const sources = itemSources[stack.itemId] ?? [];
    const direct = sources.filter((source) => source.type !== "SIMULATED_UNIVERSE");

    if (direct.length === 0) {
      const otherKey = "OTHER";
      const current = groups.get(otherKey) ?? {
        type: "OTHER" as const,
        typeLabel: "Enemigos, Universo Simulado y síntesis",
        name: "Otros orígenes",
        domainId: null,
        locations: [],
        stacks: [],
      };
      current.stacks.push(stack);
      groups.set(otherKey, current);
      continue;
    }

    for (const source of direct) {
      const key = `${source.type}\u0000${source.name}`;
      const current = groups.get(key) ?? {
        type: source.type,
        typeLabel: DOMAIN_LABEL[source.type],
        name: source.shortName,
        domainId: source.domainId,
        locations: source.locations,
        stacks: [],
      };
      current.stacks.push(stack);
      groups.set(key, current);
    }
  }

  return [...groups.entries()]
    .sort(([, a], [, b]) => {
      if (a.type === "OTHER" && b.type !== "OTHER") return 1;
      if (b.type === "OTHER" && a.type !== "OTHER") return -1;
      if (a.type !== "OTHER" && b.type !== "OTHER") {
        const byType =
          DOMAIN_ORDER.indexOf(a.type) - DOMAIN_ORDER.indexOf(b.type);
        if (byType !== 0) return byType;
      }
      return a.name.localeCompare(b.name, "es");
    })
    .map(([key, group]) => ({
      key,
      type: group.type,
      typeLabel: group.typeLabel,
      name: group.name,
      domainId: group.domainId,
      locations: group.locations,
      items: sortMaterials(mergeStacks(group.stacks), items).map((stack) => ({
        itemId: stack.itemId,
        item: items[stack.itemId] ?? null,
        quantity: stack.quantity,
      })),
    }));
}

function formatQuantity(n: number): string {
  return n.toLocaleString("es-AR");
}

/**
 * Genera el texto plano descargable o copiable con los materiales agrupados por dominio
 * y el total general de cada material (US-12).
 */
export function formatTeamExportText(
  members: readonly TeamMember[],
  total: readonly MaterialStack[],
  items: Record<number, MaterialItem>,
  domainGroups: readonly DomainFarmGroup[],
): string {
  const lines: string[] = [];
  lines.push("AstralMeta — Plan de materiales del equipo");
  lines.push("=".repeat(44));
  lines.push("");
  lines.push(`Equipo (${members.length}/${MAX_TEAM_SIZE}):`);
  for (const m of members) {
    const { current, target, includeTraces } = m.plan;
    lines.push(
      `- ${m.character.name}: Niv. ${current.level} (A${current.ascension}) -> Niv. ${target.level} (A${target.ascension})${includeTraces ? " + rastros" : ""}`,
    );
  }

  lines.push("");
  const creditsTotal =
    total.find((stack) => stack.itemId === CREDIT_ITEM_ID)?.quantity ?? 0;
  if (creditsTotal > 0) {
    lines.push(`Créditos totales: ${formatQuantity(creditsTotal)}`);
  }

  lines.push("");
  lines.push("Materiales agrupados por dominio:");
  lines.push("-".repeat(34));
  for (const group of domainGroups) {
    const title =
      group.type === "OTHER"
        ? group.typeLabel
        : `${group.typeLabel}: ${group.name}`;
    lines.push("");
    lines.push(`[${title}]`);
    if (group.locations.length > 0) {
      const locs = group.locations.map((l) => `${l.world} (${l.area})`).join(" · ");
      lines.push(`  Ubicación: ${locs}`);
    }
    for (const entry of group.items) {
      const name = entry.item?.name ?? `Ítem #${entry.itemId}`;
      lines.push(`  - ${name} x${formatQuantity(entry.quantity)}`);
    }
  }

  lines.push("");
  lines.push("Total general:");
  lines.push("-".repeat(14));
  for (const stack of total) {
    const name = items[stack.itemId]?.name ?? `Ítem #${stack.itemId}`;
    lines.push(`- ${name} x${formatQuantity(stack.quantity)}`);
  }

  return lines.join("\n");
}

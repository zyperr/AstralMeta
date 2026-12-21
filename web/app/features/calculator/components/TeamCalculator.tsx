"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  defaultPlan,
  normalizePlan,
  type ExpTable,
  type MaterialItem,
  type MaterialPlan,
} from "../../../core/utils/character-materials";
import { RARITY_STYLE } from "../../../core/utils/game.meta";
import {
  MATERIAL_RARITY_TEXT,
  type MaterialRarity,
} from "../../../core/utils/material.meta";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type {
  CalculatorCharacter,
  ItemDomainSource,
  TeamMember,
} from "../interfaces/calculator.interface";
import { fetchCharacterMaterialCosts } from "../services/calculator.service";
import {
  combineTeamMaterials,
  formatTeamExportText,
  groupMaterialsByDomain,
  MAX_TEAM_SIZE,
  parseStoredTeam,
  serializeTeam,
  TEAM_STORAGE_KEY,
} from "../utils/calculator.utils";
import { CharacterPickerDialog } from "./CharacterPickerDialog";
import { TeamMemberCard } from "./TeamMemberCard";

interface TeamCalculatorProps {
  characters: CalculatorCharacter[];
  expTable: ExpTable | null;
  itemSources: Record<number, ItemDomainSource[]>;
}

type ResultView = "domains" | "total";

function rarityClass(rarity: number): string {
  if (rarity >= 1 && rarity <= 5) {
    return MATERIAL_RARITY_TEXT[rarity as MaterialRarity];
  }
  return "text-mute";
}

function MaterialRowCard({
  itemId,
  item,
  quantity,
}: {
  itemId: number;
  item: MaterialItem | null;
  quantity: number;
}) {
  const name = item?.name ?? `Ítem #${itemId}`;
  return (
    <Link
      href={ROUTES.material(itemId)}
      className={`group flex min-w-0 items-center gap-3 rounded-xs border border-line bg-void/65 p-2.5 transition-colors hover:border-brass/70 hover:bg-hull-2 ${FOCUS_RING}`}
    >
      <div className="relative size-10 shrink-0 overflow-hidden rounded-xs border border-line bg-hull">
        {item?.icon ? (
          <Image
            src={item.icon}
            alt=""
            width={40}
            height={40}
            sizes="40px"
            className="size-full object-contain p-0.5"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-full items-center justify-center font-mono text-xs text-mute"
          >
            ?
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ivory group-hover:text-brass">
          {name}
        </p>
        {item && item.rarity > 0 && (
          <p className={`font-mono text-[11px] ${rarityClass(item.rarity)}`}>
            ★{item.rarity}
          </p>
        )}
      </div>
      <span className="shrink-0 font-mono text-sm font-semibold text-brass">
        ×{quantity.toLocaleString("es-AR")}
      </span>
    </Link>
  );
}

export function TeamCalculator({
  characters,
  expTable,
  itemSources,
}: TeamCalculatorProps) {
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<ResultView>("domains");
  const [copied, setCopied] = useState(false);
  // Arranca en true en servidor y cliente (misma salida al hidratar); el efecto de restauración lo apaga.
  const [restoring, setRestoring] = useState(true);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Si la restauración falla en parte, evita que el primer guardado pise lo que había en localStorage.
  const skipNextSave = useRef(false);

  // Restaura el equipo guardado: solo al montar, en el cliente (nunca durante el render).
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    let raw: string | null = null;
    try {
      raw = window.localStorage.getItem(TEAM_STORAGE_KEY);
    } catch {
      raw = null; // Almacenamiento no disponible (p. ej. modo privado).
    }

    const byId = new Map(characters.map((character) => [character.id, character]));
    const saved = parseStoredTeam(raw).flatMap((entry) => {
      const character = byId.get(entry.characterId);
      return character ? [{ character, plan: entry.plan }] : [];
    });

    void (async () => {
      const results = await Promise.allSettled(
        saved.map(({ character }) => fetchCharacterMaterialCosts(character.id, signal)),
      );
      if (signal.aborted) return;

      const members: TeamMember[] = [];
      let failed = 0;
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          const { character, plan } = saved[index];
          members.push({
            character,
            costs: result.value,
            plan: normalizePlan(plan, result.value),
          });
        } else {
          failed += 1;
        }
      });

      if (failed > 0) {
        // Se activa antes de setTeam/setRestoring: ambos se agrupan en un solo render, y el efecto
        // de guardado de esa pasada se saltea para no borrar los personajes que no se pudieron cargar.
        skipNextSave.current = true;
        setLoadError(
          failed === 1
            ? "No se pudo cargar 1 personaje de tu equipo guardado. Recarga la página para reintentar."
            : `No se pudieron cargar ${failed} personajes de tu equipo guardado. Recarga la página para reintentar.`,
        );
      }
      setTeam(members);
      setRestoring(false);
    })();

    return () => controller.abort();
  }, [characters]);

  // Guarda el equipo cada vez que cambia, una vez terminada la restauración.
  useEffect(() => {
    if (restoring) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    try {
      if (team.length === 0) {
        window.localStorage.removeItem(TEAM_STORAGE_KEY);
      } else {
        window.localStorage.setItem(TEAM_STORAGE_KEY, serializeTeam(team));
      }
    } catch {
      // Sin almacenamiento disponible: la calculadora sigue funcionando sin persistir.
    }
  }, [team, restoring]);

  const selectedIds = useMemo(
    () => team.map((member) => member.character.id),
    [team],
  );

  const summary = useMemo(
    () => combineTeamMaterials(team, expTable),
    [team, expTable],
  );

  const domainGroups = useMemo(
    () => groupMaterialsByDomain(summary.total, summary.items, itemSources),
    [summary.total, summary.items, itemSources],
  );

  async function handleAddCharacter(character: CalculatorCharacter) {
    if (restoring || team.length >= MAX_TEAM_SIZE || selectedIds.includes(character.id)) return;
    setLoadingId(character.id);
    setLoadError(null);
    try {
      const costs = await fetchCharacterMaterialCosts(character.id);
      setTeam((prev) => {
        if (prev.length >= MAX_TEAM_SIZE || prev.some((m) => m.character.id === character.id)) {
          return prev;
        }
        return [...prev, { character, costs, plan: defaultPlan(costs) }];
      });
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los materiales del personaje",
      );
    } finally {
      setLoadingId(null);
    }
  }

  function handleChangePlan(characterId: number, plan: MaterialPlan) {
    setTeam((prev) =>
      prev.map((member) =>
        member.character.id === characterId ? { ...member, plan } : member,
      ),
    );
  }

  function handleRemove(characterId: number) {
    setTeam((prev) => prev.filter((member) => member.character.id !== characterId));
  }

  async function handleCopy() {
    if (team.length === 0) return;
    const text = formatTeamExportText(
      team,
      summary.total,
      summary.items,
      domainGroups,
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setLoadError("No se pudo copiar al portapapeles en este navegador.");
    }
  }

  function handleDownload() {
    if (team.length === 0) return;
    const text = formatTeamExportText(
      team,
      summary.total,
      summary.items,
      domainGroups,
    );
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "astralmeta-materiales-equipo.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const teamFull = team.length >= MAX_TEAM_SIZE;
  const emptySlots = Math.max(0, MAX_TEAM_SIZE - team.length);

  return (
    <div className="mt-8 grid grid-cols-1 gap-10">
      <section aria-labelledby="team-heading" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2.5">
            <h2 id="team-heading" className="font-display text-2xl font-semibold text-ivory">
              Equipo
              <span className="ml-2.5 align-middle font-mono text-base font-medium text-brass">
                {team.length}/{MAX_TEAM_SIZE}
              </span>
            </h2>

            {team.length > 0 && (
              <ul aria-label="Integrantes del equipo" className="flex min-w-0 flex-wrap items-center gap-1.5">
                {team.map((member) => (
                  <li key={member.character.id}>
                    <a
                      href={`#integrante-${member.character.id}`}
                      title={member.character.name}
                      aria-label={`Ir a ${member.character.name}`}
                      className={`relative block size-9 overflow-hidden rounded-xs border border-line bg-void/70 bg-gradient-to-t ${RARITY_STYLE[member.character.rarity].strip} to-transparent transition-colors hover:border-brass/70 ${FOCUS_RING}`}
                    >
                      <Image
                        src={member.character.icon}
                        alt=""
                        width={36}
                        height={36}
                        sizes="36px"
                        className="size-full object-cover"
                      />
                    </a>
                  </li>
                ))}
                {Array.from({ length: emptySlots }).map((_, index) => (
                  <li
                    key={`slot-${index}`}
                    aria-hidden="true"
                    className="size-9 rounded-xs border border-dashed border-line"
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {team.length > 0 && (
              <button
                type="button"
                onClick={() => setTeam([])}
                className={`h-9 rounded-xs border border-line px-3 text-xs text-mute transition-colors hover:border-line-strong hover:text-ivory ${FOCUS_RING}`}
              >
                Limpiar equipo
              </button>
            )}
            <button
              type="button"
              disabled={teamFull}
              aria-disabled={restoring || teamFull ? true : undefined}
              onClick={() => {
                if (restoring) return;
                setPickerOpen(true);
              }}
              className={`h-9 rounded-xs border px-3.5 text-sm font-medium transition-colors ${
                restoring || teamFull
                  ? "cursor-not-allowed border-line bg-hull/50 text-faint"
                  : "border-brass bg-hull text-brass hover:bg-hull-2"
              } ${FOCUS_RING}`}
            >
              + Añadir personaje
            </button>
          </div>
        </div>

        {loadError && (
          <p
            role="alert"
            className="mt-4 rounded-xs border border-rose-400/40 bg-rose-950/30 px-4 py-2.5 text-sm text-rose-200"
          >
            {loadError}
          </p>
        )}

        {team.length > 0 && (
          <div className="mt-5 grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {team.map((member) => (
              <div
                key={member.character.id}
                id={`integrante-${member.character.id}`}
                className="min-w-0 scroll-mt-24"
              >
                <TeamMemberCard
                  member={member}
                  onChangePlan={(plan) => handleChangePlan(member.character.id, plan)}
                  onRemove={() => handleRemove(member.character.id)}
                />
              </div>
            ))}
          </div>
        )}

        {restoring && team.length === 0 ? (
          <p
            role="status"
            className="mt-5 flex min-h-[126px] items-center justify-center rounded-xs border border-dashed border-line bg-hull/40 p-4 text-center text-sm text-mute"
          >
            Restaurando tu equipo…
          </p>
        ) : team.length === 0 ? (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className={`mt-5 flex min-h-[126px] w-full min-w-0 flex-col items-center justify-center gap-1.5 rounded-xs border border-dashed border-line-strong bg-hull/40 p-4 text-center transition-colors hover:border-brass/70 hover:bg-hull ${FOCUS_RING}`}
          >
            <span aria-hidden="true" className="font-display text-lg font-semibold text-brass">
              +
            </span>
            <span className="text-sm font-medium text-soft">
              Añadir personaje (1/{MAX_TEAM_SIZE})
            </span>
            <span className="text-xs text-mute">
              Elige hasta {MAX_TEAM_SIZE} personajes para sumar sus materiales
            </span>
          </button>
        ) : !teamFull ? (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className={`mt-4 flex min-h-12 w-full min-w-0 items-center justify-center gap-2 rounded-xs border border-dashed border-line-strong bg-hull/40 px-4 py-2 text-center text-sm font-medium text-soft transition-colors hover:border-brass/70 hover:bg-hull ${FOCUS_RING}`}
          >
            <span aria-hidden="true" className="font-display text-base font-semibold text-brass">
              +
            </span>
            Añadir personaje ({team.length + 1}/{MAX_TEAM_SIZE})
          </button>
        ) : null}
      </section>

      <section aria-labelledby="results-heading" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
          <div className="min-w-0">
            <h2 id="results-heading" className="font-display text-2xl font-semibold text-ivory">
              Materiales necesarios
            </h2>
            {team.length > 0 && (
              <p className="mt-1 text-sm text-mute">
                {summary.total.length} ítems distintos ·{" "}
                <span className="font-mono text-brass">
                  {summary.creditsTotal.toLocaleString("es-AR")}
                </span>{" "}
                Créditos totales
              </p>
            )}
          </div>

          {team.length > 0 && (
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div
                role="tablist"
                aria-label="Modo de visualización"
                className="inline-flex rounded-xs border border-line bg-hull p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "domains"}
                  onClick={() => setView("domains")}
                  className={`h-8 rounded-xs px-3 text-xs font-medium transition-colors ${
                    view === "domains"
                      ? "bg-hull-2 text-ivory"
                      : "text-mute hover:text-ivory"
                  } ${FOCUS_RING}`}
                >
                  Por dominio
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "total"}
                  onClick={() => setView("total")}
                  className={`h-8 rounded-xs px-3 text-xs font-medium transition-colors ${
                    view === "total"
                      ? "bg-hull-2 text-ivory"
                      : "text-mute hover:text-ivory"
                  } ${FOCUS_RING}`}
                >
                  Total general
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                className={`h-9 rounded-xs border border-line bg-hull px-3 text-xs font-medium text-ivory transition-colors hover:border-brass/70 ${FOCUS_RING}`}
              >
                {copied ? "Lista copiada" : "Copiar lista"}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className={`h-9 rounded-xs border border-brass bg-hull px-3 text-xs font-medium text-brass transition-colors hover:bg-hull-2 ${FOCUS_RING}`}
              >
                Descargar .txt
              </button>
            </div>
          )}
        </div>

        {!expTable && (
          <p className="mt-4 rounded-xs border border-line bg-hull/70 px-4 py-2.5 text-xs text-mute">
            No se pudo cargar la tabla de EXP de personaje; el cálculo no incluye libros de
            experiencia ni sus créditos.
          </p>
        )}

        {summary.warnings.length > 0 && (
          <div className="mt-4 rounded-xs border border-brass/40 bg-hull p-3.5 text-xs text-soft">
            <p className="font-semibold text-brass">Avisos de requisitos:</p>
            <ul className="mt-1.5 grid gap-1 text-mute">
              {summary.warnings.map((entry) => (
                <li key={entry.characterId}>
                  <span className="font-medium text-ivory">{entry.characterName}:</span>{" "}
                  {entry.warnings.map((w) => w.message).join(" · ")}
                </li>
              ))}
            </ul>
          </div>
        )}

        {team.length === 0 ? (
          <p className="mt-5 border border-dashed border-line-strong px-6 py-10 text-center text-sm text-mute">
            Añade al menos un personaje para ver el total de materiales y agruparlo por dominio de
            farmeo.
          </p>
        ) : summary.total.length === 0 ? (
          <p className="mt-5 border border-dashed border-line px-6 py-8 text-center text-sm text-mute">
            Con el rango actual no necesitas materiales adicionales.
          </p>
        ) : view === "domains" ? (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {domainGroups.map((group) => (
              <div key={group.key} className="relative min-w-0 p-px">
                <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
                <div className="chamfer relative flex h-full min-w-0 flex-col bg-hull p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] tracking-wide text-brass uppercase">
                        {group.typeLabel}
                      </p>
                      <h3 className="mt-0.5 font-display text-lg font-semibold text-ivory [overflow-wrap:anywhere]">
                        {group.name}
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-mute">
                      {group.items.length} {group.items.length === 1 ? "material" : "materiales"}
                    </span>
                  </div>

                  {group.locations.length > 0 && (
                    <p className="mt-2.5 text-xs text-mute [overflow-wrap:anywhere]">
                      {group.locations.map((l) => `${l.world} (${l.area})`).join(" · ")}
                    </p>
                  )}

                  <div className="mt-3 grid grid-cols-1 gap-2">
                    {group.items.map((entry) => (
                      <MaterialRowCard
                        key={entry.itemId}
                        itemId={entry.itemId}
                        item={entry.item}
                        quantity={entry.quantity}
                      />
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {summary.total.map((stack) => (
              <MaterialRowCard
                key={stack.itemId}
                itemId={stack.itemId}
                item={summary.items[stack.itemId] ?? null}
                quantity={stack.quantity}
              />
            ))}
          </div>
        )}
      </section>

      <CharacterPickerDialog
        open={pickerOpen}
        characters={characters}
        selectedIds={selectedIds}
        loadingId={loadingId}
        onSelect={handleAddCharacter}
        onRemove={handleRemove}
        onClose={() => setPickerOpen(false)}
      />
    </div>
  );
}

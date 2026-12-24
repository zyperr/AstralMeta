"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useState, type KeyboardEvent } from "react";
import { PathGlyph } from "../../../core/components/PathGlyph";
import {
  ascensionsForLevel,
  defaultPlan,
  MAX_CHARACTER_LEVEL,
  MIN_CHARACTER_LEVEL,
  normalizePlan,
  type MaterialPlan,
} from "../../../core/utils/character-materials";
import { ELEMENTS, PATHS, RARITY_STYLE } from "../../../core/utils/game.meta";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { TeamMember } from "../interfaces/calculator.interface";

interface TeamMemberCardProps {
  member: TeamMember;
  onChangePlan: (plan: MaterialPlan) => void;
  onRemove: () => void;
}

const INPUT_CLASS = `h-9 rounded-xs border border-line bg-void px-2 font-mono text-sm text-ivory ${FOCUS_RING}`;

interface LevelInputProps {
  value: number;
  min: number;
  max: number;
  onCommit: (level: number) => void;
  ariaLabel?: string;
}

/**
 * Campo numérico con borrador local: mientras escribes solo cambia el texto y el
 * nivel se aplica (y se ajusta al rango) al salir del campo o con Enter.
 */
function LevelInput({ value, min, max, onCommit, ariaLabel }: LevelInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft !== null) {
      const trimmed = draft.trim();
      const parsed = Number(trimmed);
      if (trimmed !== "" && Number.isFinite(parsed)) {
        onCommit(Math.round(parsed));
      }
    }
    setDraft(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      setDraft(null);
    }
  };

  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft ?? String(value)}
      aria-label={ariaLabel}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      className={`w-16 ${INPUT_CLASS}`}
    />
  );
}

export function TeamMemberCard({
  member,
  onChangePlan,
  onRemove,
}: TeamMemberCardProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const { character, costs, plan } = member;

  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];
  const rarityStyle = RARITY_STYLE[character.rarity];

  const updatePlan = (next: MaterialPlan) => {
    onChangePlan(normalizePlan(next, costs));
  };

  const currentAscensions = ascensionsForLevel(plan.current.level);
  const targetAscensions = ascensionsForLevel(plan.target.level);

  return (
    <article className="relative min-w-0 p-px">
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
      <div className="chamfer relative min-w-0 bg-hull p-4">
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Quitar a ${character.name} del equipo`}
          title={`Quitar a ${character.name} del equipo`}
          className={`absolute cursor-pointer right-2.5 top-2.5 z-10 inline-flex size-8 items-center justify-center rounded-xs border border-line bg-void/70 text-base leading-none text-mute transition-colors hover:border-rose-400/60 hover:text-rose-300 ${FOCUS_RING}`}
        >
          <span aria-hidden="true">✕</span>
        </button>

        <div className="flex items-start gap-3.5">
          <Link
            href={ROUTES.character(character.id)}
            className={`relative size-14 shrink-0 overflow-hidden rounded-xs border border-line bg-void/70 bg-gradient-to-t ${rarityStyle.strip} to-transparent ${FOCUS_RING}`}
          >
            <Image
              src={character.icon}
              alt={character.name}
              width={56}
              height={56}
              sizes="56px"
              className="size-full object-cover"
            />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2 pr-9">
              <Link
                href={ROUTES.character(character.id)}
                className={`min-w-0 truncate font-body text-base font-semibold text-ivory hover:text-brass ${FOCUS_RING}`}
              >
                {character.name}
              </Link>
              <span className={`shrink-0 font-mono text-xs ${rarityStyle.chip}`}>
                ★{character.rarity}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mute">
              <span style={{ color: element.text }}>{element.label}</span>
              <span className="inline-flex items-center gap-1">
                <PathGlyph path={character.path} className="size-3.5 shrink-0" />
                {path.label}
              </span>
            </div>

            <p className="mt-2 font-mono text-xs text-soft">
              <span className="block [overflow-wrap:anywhere]">
                Niv. {plan.current.level} (A{plan.current.ascension}) → Niv. {plan.target.level} (A
                {plan.target.ascension})
              </span>
              <span className="block text-mute">
                {plan.includeTraces ? "Rastros sí" : "Sin rastros"}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-3.5 border-t border-line pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={panelId}
              onClick={() => setExpanded((v) => !v)}
              className={`h-8 rounded-xs border border-line bg-void/70 px-2.5 text-xs font-medium text-ivory transition-colors hover:border-brass/70 ${FOCUS_RING}`}
            >
              {expanded ? "Ocultar ajustes" : "Ajustar niveles"}
            </button>
            <button
              type="button"
              onClick={() => onChangePlan(defaultPlan(costs))}
              className={`h-8 rounded-xs border border-line px-2.5 text-xs text-mute transition-colors hover:border-line-strong hover:text-ivory ${FOCUS_RING}`}
            >
              Todo al máx.
            </button>
          </div>
        </div>

        {expanded && (
          <div id={panelId} className="mt-4 grid grid-cols-1 gap-4 border-t border-line pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <fieldset className="grid min-w-0 gap-2 rounded-xs border border-line bg-void/40 p-3">
                <legend className="px-1 text-xs font-medium text-mute">Nivel actual</legend>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-soft">
                    Niv.
                    <LevelInput
                      min={MIN_CHARACTER_LEVEL}
                      max={MAX_CHARACTER_LEVEL}
                      value={plan.current.level}
                      ariaLabel={`Nivel actual de ${character.name}`}
                      onCommit={(level) =>
                        updatePlan({ ...plan, current: { ...plan.current, level } })
                      }
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-soft">
                    Asc.
                    <select
                      value={plan.current.ascension}
                      onChange={(e) =>
                        updatePlan({
                          ...plan,
                          current: { ...plan.current, ascension: Number(e.target.value) },
                        })
                      }
                      className={INPUT_CLASS}
                    >
                      {currentAscensions.map((asc) => (
                        <option key={asc} value={asc}>
                          A{asc}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </fieldset>

              <fieldset className="grid min-w-0 gap-2 rounded-xs border border-line bg-void/40 p-3">
                <legend className="px-1 text-xs font-medium text-brass">Objetivo</legend>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-1.5 text-xs text-soft">
                    Niv.
                    <LevelInput
                      min={plan.current.level}
                      max={MAX_CHARACTER_LEVEL}
                      value={plan.target.level}
                      ariaLabel={`Nivel objetivo de ${character.name}`}
                      onCommit={(level) =>
                        updatePlan({ ...plan, target: { ...plan.target, level } })
                      }
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-soft">
                    Asc.
                    <select
                      value={plan.target.ascension}
                      onChange={(e) =>
                        updatePlan({
                          ...plan,
                          target: { ...plan.target, ascension: Number(e.target.value) },
                        })
                      }
                      className={INPUT_CLASS}
                    >
                      {targetAscensions.map((asc) => (
                        <option key={asc} value={asc}>
                          A{asc}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </fieldset>
            </div>

            {costs.skills.length > 0 && (
              <div className="grid gap-2">
                <p className="text-xs font-medium text-mute">Habilidades (actual → objetivo)</p>
                {/* Una columna en md: las tarjetas van de a dos y las etiquetas no caben. */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2">
                  {costs.skills.map((skill) => {
                    const cur = plan.current.skills[skill.anchor] ?? 1;
                    const tgt = plan.target.skills[skill.anchor] ?? cur;
                    const levels = Array.from({ length: skill.maxLevel }, (_, i) => i + 1);
                    return (
                      <div
                        key={skill.anchor}
                        className="flex min-w-0 items-center justify-between gap-2 rounded-xs border border-line bg-void/40 px-2.5 py-1.5 text-xs"
                      >
                        <span className="min-w-0 break-words leading-tight text-soft" title={skill.label}>
                          {skill.label}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <select
                            aria-label={`${skill.label} actual de ${character.name}`}
                            value={cur}
                            onChange={(e) =>
                              updatePlan({
                                ...plan,
                                current: {
                                  ...plan.current,
                                  skills: {
                                    ...plan.current.skills,
                                    [skill.anchor]: Number(e.target.value),
                                  },
                                },
                              })
                            }
                            className={`h-7 rounded-xs border border-line bg-void px-1.5 font-mono text-xs text-ivory ${FOCUS_RING}`}
                          >
                            {levels.map((lv) => (
                              <option key={lv} value={lv}>
                                {lv}
                              </option>
                            ))}
                          </select>
                          <span aria-hidden="true" className="text-mute">
                            →
                          </span>
                          <select
                            aria-label={`${skill.label} objetivo de ${character.name}`}
                            value={tgt}
                            onChange={(e) =>
                              updatePlan({
                                ...plan,
                                target: {
                                  ...plan.target,
                                  skills: {
                                    ...plan.target.skills,
                                    [skill.anchor]: Number(e.target.value),
                                  },
                                },
                              })
                            }
                            className={`h-7 rounded-xs border border-line bg-void px-1.5 font-mono text-xs text-brass ${FOCUS_RING}`}
                          >
                            {levels
                              .filter((lv) => lv >= cur)
                              .map((lv) => (
                                <option key={lv} value={lv}>
                                  {lv}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-soft">
              <input
                type="checkbox"
                checked={plan.includeTraces}
                onChange={(e) =>
                  updatePlan({
                    ...plan,
                    includeTraces: e.target.checked,
                  })
                }
                className={`size-4 accent-brass ${FOCUS_RING}`}
              />
              Incluir rastros mayores y menores
            </label>
          </div>
        )}
      </div>
    </article>
  );
}

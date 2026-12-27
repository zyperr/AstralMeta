"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import type { Gender } from "../../../core/utils/game-text";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { CharacterSkill, CharacterTraces as Traces } from "../interfaces/character.interface";
import { usesEnergy } from "../utils/character.skill-chips";
import { skillTabLabel } from "../utils/character.skills";
import { CharacterTraces } from "./CharacterTraces";
import { SkillCard } from "./SkillCard";

interface CharacterSkillsProps {
  skills: CharacterSkill[];
  /** Versión mejorada de las habilidades; null si el personaje no la tiene. */
  enhancedSkills: CharacterSkill[] | null;
  /** Rastros del set normal; null si no hay. */
  traces: Traces | null;
  /** Rastros de la versión mejorada; null si no los tiene. */
  enhancedTraces: Traces | null;
  /** Lo que cuesta la definitiva (max_sp); casi siempre es energía. */
  energy: number | null;
  /** Color del elemento (variable CSS), para los sliders de nivel. */
  elementColor: string;
  characterName: string;
  /** Género del Trazacaminos para {F#…}{M#…}; por defecto "male". */
  gender?: Gender;
}

interface SkillGroup {
  type: string;
  items: { skill: CharacterSkill; key: string }[];
}

/** Agrupa por tipo en el orden en que vienen. La clave de nivel es `${tipo}#${índice dentro del tipo}`. */
function groupByType(skills: CharacterSkill[]): SkillGroup[] {
  const groups: SkillGroup[] = [];
  for (const skill of skills) {
    let group = groups.find((g) => g.type === skill.type);
    if (!group) {
      group = { type: skill.type, items: [] };
      groups.push(group);
    }
    group.items.push({ skill, key: `${skill.type}#${group.items.length}` });
  }
  return groups;
}

/** Clave de la pestaña de rastros; ningún type_text del juego tiene esta forma. */
const TRACES_TAB = "__traces__";

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// Foco hacia adentro: el contenedor con scroll horizontal recortaría el anillo exterior.
const TAB_FOCUS =
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brass";

export function CharacterSkills({
  skills,
  enhancedSkills,
  traces,
  enhancedTraces,
  energy,
  elementColor,
  characterName,
  gender = "male",
}: CharacterSkillsProps) {
  const baseId = useId();
  const [enhanced, setEnhanced] = useState(false);
  const [activeType, setActiveType] = useState<string | null>(null);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const current = enhanced && enhancedSkills ? enhancedSkills : skills;

  const currentTraces = enhanced && enhancedTraces ? enhancedTraces : traces;

  if (current.length === 0 && !currentTraces) {
    return (
      <p className="border border-line bg-hull p-5 text-soft">
        Este personaje todavía no tiene habilidades cargadas.
      </p>
    );
  }

  const groups = groupByType(current);
  const tabs = groups.map((group) => ({
    key: group.type,
    label: skillTabLabel(group.type),
    count: group.items.length,
  }));
  if (currentTraces) tabs.push({ key: TRACES_TAB, label: "Rastros", count: 0 });
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.key === activeType),
  );
  // undefined en la pestaña de rastros, que va después de todos los grupos.
  const active: SkillGroup | undefined = groups[activeIndex];
  const ultimateId = current.find((s) => s.kind === "ultimate")?.id ?? null;
  const cost = { amount: energy, isEnergy: usesEnergy([...skills, ...(enhancedSkills ?? [])]) };
  const panelId = `${baseId}-panel`;
  const tabId = (index: number) => `${baseId}-tab-${index}`;

  const selectTab = (index: number) => {
    setActiveType(tabs[index].key);
    tabRefs.current[index]?.focus();
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = tabs.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = activeIndex === last ? 0 : activeIndex + 1;
        break;
      case "ArrowLeft":
        next = activeIndex === 0 ? last : activeIndex - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    selectTab(next);
  };

  return (
    <div style={{ "--el": elementColor } as CSSProperties}>
      {enhancedSkills && (
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            role="switch"
            aria-checked={enhanced}
            onClick={() => setEnhanced((value) => !value)}
            className={`inline-flex min-h-11 items-center gap-3 text-sm font-medium text-ivory ${FOCUS_RING}`}
          >
            <span
              aria-hidden="true"
              className={`relative h-6 w-11 flex-none rounded-full border transition-colors ${
                enhanced ? "border-brass bg-brass/30" : "border-line-strong bg-line"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 size-4.5 rounded-full transition-transform motion-reduce:transition-none ${
                  enhanced ? "translate-x-5 bg-brass" : "translate-x-0 bg-mute"
                }`}
              />
            </span>
            Versión mejorada
          </button>
          <p className="text-xs text-mute">
            {enhancedTraces
              ? "Cambia multiplicadores y descripciones de las habilidades y los rastros."
              : "Cambia multiplicadores y descripciones de todas las habilidades."}
          </p>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Tipos de habilidad"
        className="flex overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((tab, index) => {
          const selected = index === activeIndex;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={tabId(index)}
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveType(tab.key)}
              onKeyDown={onTabKeyDown}
              className={`relative inline-flex min-h-11 flex-none items-center gap-1.5 px-4 text-sm font-medium whitespace-nowrap transition-colors ${TAB_FOCUS} ${
                selected
                  ? "text-ivory after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brass"
                  : "text-mute hover:text-ivory"
              }`}
            >
              {tab.label}
              {tab.count > 1 && (
                <span className="font-mono text-[11px] text-mute">{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabId(activeIndex)}
        className="mt-4 flex flex-col gap-4"
      >
        {!active && currentTraces && (
          <CharacterTraces
            key={enhanced ? "e" : "n"}
            traces={currentTraces}
            characterName={characterName}
            gender={gender}
          />
        )}
        {active?.items.map(({ skill, key }) => {
          const level = clamp(levels[key] ?? skill.defaultLevel, 1, skill.maxLevel);
          return (
            <SkillCard
              key={`${enhanced ? "e" : "n"}-${skill.id}`}
              skill={skill}
              level={level}
              onLevelChange={(value) => setLevels((prev) => ({ ...prev, [key]: value }))}
              cost={skill.id === ultimateId ? cost : null}
              characterName={characterName}
              gender={gender}
              sliderId={`skill-level-${skill.id}`}
            />
          );
        })}
      </div>
    </div>
  );
}

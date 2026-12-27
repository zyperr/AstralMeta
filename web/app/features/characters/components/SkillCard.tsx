"use client";

import Image from "next/image";
import { GameText } from "../../../core/components/GameText";
import { LevelSlider } from "../../../core/components/LevelSlider";
import type { Gender } from "../../../core/utils/game-text";
import type { CharacterSkill } from "../interfaces/character.interface";
import { skillChips, type UltimateCost } from "../utils/character.skill-chips";

interface SkillCardProps {
  skill: CharacterSkill;
  level: number;
  onLevelChange: (level: number) => void;
  /** Coste de la definitiva; null en las demás tarjetas. */
  cost: UltimateCost | null;
  characterName: string;
  sliderId: string;
  /** Género del Trazacaminos para {F#…}{M#…}; por defecto "male". */
  gender?: Gender;
}

const CHIP =
  "inline-flex min-h-7 flex-wrap items-center gap-x-1.5 rounded-xs border border-line bg-hull px-2.5 py-1 text-xs text-soft";

export function SkillCard({
  skill,
  level,
  onLevelChange,
  cost,
  characterName,
  sliderId,
  gender = "male",
}: SkillCardProps) {
  const hasParams = skill.params.length > 0;
  const hasSlider = skill.maxLevel > 1 && hasParams;
  const chips = skillChips(skill.combat, cost);

  return (
    <article className="relative [--cut:14px]">
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
      <div className="chamfer relative m-px bg-hull p-4 sm:p-5">
        <div className="flex items-start gap-3 sm:gap-4">
          <div
            aria-hidden={skill.icon ? undefined : true}
            className="relative size-12 flex-none overflow-hidden rounded-xs bg-void/60"
          >
            {skill.icon && (
              <Image
                src={skill.icon}
                alt=""
                width={48}
                height={48}
                sizes="48px"
                className="size-12 object-contain"
              />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs tracking-wide text-mute uppercase">{skill.type}</p>
            <h3 className="font-body text-lg font-semibold text-ivory">{skill.name}</h3>
            {(skill.effect !== "" || chips.length > 0) && (
              <ul className="mt-2 flex flex-wrap items-center gap-2">
                {skill.effect && <li className={CHIP}>{skill.effect}</li>}
                {chips.map(({ label, value, spoken }) => (
                  <li key={`${label} ${value}`} className={CHIP}>
                    <span className="text-mute">{label}</span>
                    <span aria-hidden={spoken ? true : undefined} className="font-mono text-ivory">
                      {value}
                    </span>
                    {spoken && <span className="sr-only">{spoken}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {hasSlider && (
          <div className="mt-4">
            <p className="font-mono text-sm font-medium text-ivory">
              Nv. {level}/{skill.maxLevel}
            </p>
            <LevelSlider
              id={sliderId}
              label={
                <>
                  Nivel<span className="sr-only"> de {skill.name}</span>
                </>
              }
              value={level}
              min={1}
              max={skill.maxLevel}
              onChange={onLevelChange}
              valueText={`Nivel ${level} de ${skill.maxLevel}`}
              className="mt-1"
            />
          </div>
        )}

        <div className="mt-4">
          <GameText
            desc={skill.desc}
            params={skill.params[level - 1]}
            gender={gender}
            protectedTerms={[characterName]}
            className="leading-relaxed text-soft"
          />
          {!hasParams && skill.maxLevel > 1 && (
            <p className="mt-3 text-xs text-mute">
              La API no trae multiplicadores para esta habilidad.
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

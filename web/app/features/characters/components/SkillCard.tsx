"use client";

import Image from "next/image";
import { GameText } from "../../../core/components/GameText";
import { LevelSlider } from "../../../core/components/LevelSlider";
import type { Gender } from "../../../core/utils/game-text";
import type { CharacterSkill } from "../interfaces/character.interface";

interface SkillCardProps {
  skill: CharacterSkill;
  level: number;
  onLevelChange: (level: number) => void;
  /** Energía necesaria para la definitiva (max_sp del personaje). */
  energy: number | null;
  /** true solo en la tarjeta que debe mostrar la energía (la definitiva). */
  showEnergy: boolean;
  characterName: string;
  sliderId: string;
  /** Género del Trazacaminos para {F#…}{M#…}; por defecto "male". */
  gender?: Gender;
}

const CHIP =
  "inline-flex h-7 items-center gap-1.5 rounded-xs border border-line bg-hull px-2.5 text-xs text-soft";

export function SkillCard({
  skill,
  level,
  onLevelChange,
  energy,
  showEnergy,
  characterName,
  sliderId,
  gender = "male",
}: SkillCardProps) {
  const hasParams = skill.params.length > 0;
  const hasSlider = skill.maxLevel > 1 && hasParams;
  const energyChip = showEnergy && energy !== null && energy > 0;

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
            {(skill.effect !== "" || energyChip) && (
              <ul className="mt-2 flex flex-wrap items-center gap-2">
                {skill.effect && <li className={CHIP}>{skill.effect}</li>}
                {energyChip && (
                  <li className={CHIP} title="Energía necesaria para lanzar la definitiva">
                    <span className="text-mute">Energía:</span>
                    <span className="font-mono text-ivory">{energy}</span>
                  </li>
                )}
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

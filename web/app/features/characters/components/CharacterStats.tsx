"use client";

import { useState, type CSSProperties } from "react";
import { LevelSlider } from "../../../core/components/LevelSlider";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { PromotionStats } from "../interfaces/character.interface";
import {
  MAX_LEVEL,
  MIN_LEVEL,
  calcBaseStats,
  formatStat,
  getAscension,
  getLevelCap,
  isAscensionBoundary,
} from "../utils/character.stats";

interface CharacterStatsProps {
  promotions: PromotionStats[];
  /** Color del elemento (variable CSS), para el control del nivel. */
  elementColor: string;
}

const STAT_LABELS = [
  { key: "hp", label: "PV" },
  { key: "atk", label: "ATQ" },
  { key: "def", label: "DEF" },
  { key: "spd", label: "VEL" },
] as const;

export function CharacterStats({ promotions, elementColor }: CharacterStatsProps) {
  const [level, setLevel] = useState(MAX_LEVEL);
  const [ascended, setAscended] = useState(false);

  const stats = calcBaseStats(promotions, level, ascended);

  if (promotions.length === 0 || !stats) {
    return (
      <p className="border border-line bg-hull p-5 text-soft">
        No hay datos de estadísticas para este personaje.
      </p>
    );
  }

  const ascension = getAscension(level, ascended);
  const cap = getLevelCap(ascension);
  const canAscend = isAscensionBoundary(level);

  return (
    <div
      style={{ "--el": elementColor } as CSSProperties}
      className="relative [--cut:18px]"
    >
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
      <div className="chamfer relative m-px bg-hull p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <p className="font-mono text-3xl font-medium text-ivory">
            Nv. {level}/{cap}
          </p>
          <p className="text-sm text-mute">Ascensión {ascension}</p>
        </div>

        <LevelSlider
          id="character-level"
          label="Nivel"
          value={level}
          min={MIN_LEVEL}
          max={MAX_LEVEL}
          onChange={(value) => {
            setLevel(value);
            setAscended(false);
          }}
          valueText={`Nivel ${level} de ${cap}, ${ascended ? "ascendido" : "sin ascender"}`}
          className="mt-4"
        />

        <div className="mt-3 min-h-10">
          <label
            className={`inline-flex items-center gap-2 text-sm font-medium ${
              canAscend ? "cursor-pointer text-ivory" : "cursor-not-allowed text-faint"
            }`}
          >
            <input
              type="checkbox"
              checked={ascended}
              disabled={!canAscend}
              onChange={(e) => setAscended(e.target.checked)}
              className={`size-4 accent-(--el) disabled:cursor-not-allowed ${FOCUS_RING}`}
            />
            Ascendido
          </label>
          {!canAscend && (
            <p className="mt-1 text-xs text-mute">
              Disponible en los niveles 20, 30, 40, 50, 60 y 70
            </p>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STAT_LABELS.map(({ key, label }) => (
            <div key={key} className="rounded-xs border border-line bg-void/60 p-3">
              <dt className="text-xs font-medium tracking-wide text-mute uppercase">{label}</dt>
              <dd className="mt-1 font-mono text-2xl font-medium text-ivory">
                {formatStat(stats[key])}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

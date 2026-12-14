"use client";

import { useState, type CSSProperties } from "react";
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
      <p className="rounded-xl border border-slate-700 bg-slate-800 p-5 text-slate-300">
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
      className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <p className="font-mono text-3xl font-medium text-slate-50">
          Nv. {level}/{cap}
        </p>
        <p className="text-sm text-slate-300">Ascensión {ascension}</p>
      </div>

      <div className="mt-4">
        <label htmlFor="character-level" className="text-sm font-medium text-slate-200">
          Nivel
        </label>
        <input
          id="character-level"
          type="range"
          min={MIN_LEVEL}
          max={MAX_LEVEL}
          step={1}
          value={level}
          onChange={(e) => {
            setLevel(Number(e.target.value));
            setAscended(false);
          }}
          aria-valuetext={`Nivel ${level} de ${cap}, ${ascended ? "ascendido" : "sin ascender"}`}
          className="mt-2 block h-6 w-full cursor-pointer accent-(--el) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400"
        />
      </div>

      <div className="mt-3 min-h-10">
        <label
          className={`inline-flex items-center gap-2 text-sm font-medium ${
            canAscend ? "cursor-pointer text-slate-100" : "cursor-not-allowed text-slate-400"
          }`}
        >
          <input
            type="checkbox"
            checked={ascended}
            disabled={!canAscend}
            onChange={(e) => setAscended(e.target.checked)}
            className="size-4 accent-(--el) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 disabled:cursor-not-allowed"
          />
          Ascendido
        </label>
        {!canAscend && (
          <p className="mt-1 text-xs text-slate-400">
            Disponible en los niveles 20, 30, 40, 50, 60 y 70
          </p>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAT_LABELS.map(({ key, label }) => (
          <div key={key} className="rounded-lg border border-slate-700 bg-slate-900/60 p-3">
            <dt className="text-xs font-medium tracking-wide text-slate-300 uppercase">{label}</dt>
            <dd className="mt-1 font-mono text-2xl font-medium text-slate-50">
              {formatStat(stats[key])}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

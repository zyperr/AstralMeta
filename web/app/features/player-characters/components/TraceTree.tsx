"use client";

import { useState } from "react";
import { GameText } from "../../../core/components/GameText";
import type { Gender } from "../../../core/utils/game-text";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { TraceNodeView, TraceTree as Tree } from "../utils/trace-tree";
import { formatStatValue, statLabel } from "../utils/stat-format";
import { CatalogImage } from "./CatalogImage";
import { LevelField } from "./LevelField";
import { LockIcon } from "./GameIcons";

/** Habilidades del árbol, por su anchor (Point01..Point05). */
const SKILL_NAME: Record<number, { long: string; short: string }> = {
  1: { long: "ATQ básico", short: "Bás." },
  2: { long: "Habilidad", short: "Hab." },
  3: { long: "Definitiva", short: "Def." },
  4: { long: "Talento", short: "Tal." },
  5: { long: "Técnica", short: "Téc." },
};

const ROW_HEIGHT = 68;
const MIN_COLS = 5;

/** Bonus de un rastro menor: "ATQ +4,0 %". null si el catálogo no trae propiedades. */
function bonusText(node: TraceNodeView): string | null {
  const parts = node.trace.properties.flatMap(({ type, value }) => {
    const label = statLabel({ property: type, name: null });
    const text = formatStatValue({ property: type, value, isPercent: !type.endsWith("Delta") });
    return label && text ? [`${label} +${text}`] : [];
  });
  return parts.length > 0 ? parts.join(" · ") : null;
}

function nodeName(node: TraceNodeView): string {
  if (node.kind === "skill") return SKILL_NAME[node.trace.anchor]?.long ?? `Habilidad ${node.trace.anchor}`;
  return node.trace.name ?? bonusText(node) ?? `Traza ${node.trace.anchor}`;
}

const STATE_TEXT = {
  active: "Activa",
  off: "Apagada",
  locked: "Bloqueada",
} as const;

function stateSentence(node: TraceNodeView, editing: boolean): string {
  if (node.kind === "skill") {
    return node.level === null ? "Sin nivel guardado." : `Nivel ${node.level}.`;
  }
  if (node.state === "active") return editing ? "Activa. Tocala para apagarla, con las que dependen de ella." : "Activa.";
  if (node.state === "locked") {
    const need = node.trace.levels?.[0];
    const parts = [
      node.trace.requiredPromotion > 0 && `la ascensión ${node.trace.requiredPromotion}`,
      need && need.level > 0 && `el nivel ${need.level}`,
    ].filter(Boolean);
    return parts.length > 0 ? `Bloqueada: se desbloquea con ${parts.join(" y ")}.` : "Bloqueada.";
  }
  return editing ? "Apagada. Tocala para activarla." : "Apagada: no está activa en lo que guardamos.";
}

/** Cómo se edita el árbol: tocar una traza la enciende o la apaga; las habilidades tienen nivel. */
export interface TraceEdit {
  onToggle: (node: TraceNodeView) => void;
  /** Hasta qué nivel llega la habilidad con el nivel y la ascensión de ahora. */
  skillMax: (node: TraceNodeView) => number;
  onSkillLevel: (node: TraceNodeView, level: number) => void;
}

interface TraceTreeProps {
  tree: Tree;
  gender: Gender;
  characterName: string;
  /** Sin esto el árbol es de solo lectura. */
  edit?: TraceEdit;
}

/**
 * Árbol de habilidades y rastros, solo lectura (R21). Cada nodo se puede tocar para ver su nombre y su
 * efecto. El estado se distingue por el borde (lleno, punteado o con candado) y por el texto, no por el
 * color. La edición (T10) se suma sobre este mismo árbol.
 */
export function TraceTree({ tree, gender, characterName, edit }: TraceTreeProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const cols = Math.max(tree.cols, MIN_COLS);
  const selected = tree.nodes.find((node) => node.id === selectedId) ?? null;
  const byId = new Map(tree.nodes.map((node) => [node.id, node]));

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-mute">
        <span className="font-mono text-soft">
          {tree.counts.active} de {tree.counts.total}
        </span>{" "}
        trazas activas. {edit ? "Tocá una para encenderla o apagarla." : "Tocá una para ver qué es."}
      </p>

      <div className="relative w-full" style={{ height: tree.rows * ROW_HEIGHT }}>
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${cols} ${tree.rows}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          {tree.edges.map(({ from, to }) => {
            const a = byId.get(from);
            const b = byId.get(to);
            if (!a || !b) return null;
            const live = b.state === "active";
            return (
              <line
                key={`${from}-${to}`}
                x1={a.col + 0.5}
                y1={a.row + 0.5}
                x2={b.col + 0.5}
                y2={b.row + 0.5}
                vectorEffect="non-scaling-stroke"
                strokeWidth={2}
                strokeDasharray={live ? undefined : "3 5"}
                className={live ? "stroke-brass" : "stroke-line-strong"}
              />
            );
          })}
        </svg>
        {tree.nodes.map((node) => (
          <div
            key={node.id}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5"
            style={{ left: `${((node.col + 0.5) / cols) * 100}%`, top: `${((node.row + 0.5) / tree.rows) * 100}%` }}
          >
            <NodeButton
              node={node}
              selected={selectedId === node.id}
              onSelect={() => {
                setSelectedId(node.id);
                if (edit && node.kind !== "skill") edit.onToggle(node);
              }}
            />
            {node.kind === "skill" && (
              <span className="font-mono text-xs text-mute">{SKILL_NAME[node.trace.anchor]?.short}</span>
            )}
          </div>
        ))}
      </div>

      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-soft" aria-label="Significado de los nodos">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3.5 rounded-full border-2 border-brass bg-hull-2" />
          Activa
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3.5 rounded-full border-2 border-dashed border-line-strong bg-void" />
          Apagada
        </li>
        <li className="flex items-center gap-1.5">
          <LockIcon className="size-3.5 text-faint" />
          Bloqueada
        </li>
      </ul>

      {/* Alto mínimo: elegir un nodo no corre lo que está debajo (L11). */}
      <div className={edit ? "min-h-36" : undefined}>
      {selected && (
        <div className="border border-line bg-hull p-3 text-sm leading-normal" aria-label="Detalle del nodo elegido" role="group">
          <p className="font-semibold text-ivory">{nodeName(selected)}</p>
          {selected.kind === "minor" && bonusText(selected) && selected.trace.name && (
            <p className="mt-1 font-mono text-brass">{bonusText(selected)}</p>
          )}
          {selected.kind === "major" && selected.trace.desc && (
            <GameText
              desc={selected.trace.desc}
              params={selected.trace.params}
              gender={gender}
              protectedTerms={[characterName]}
              className="mt-2 text-soft"
            />
          )}
          <p className="mt-2 text-mute">{stateSentence(selected, Boolean(edit))}</p>
          {edit && selected.kind === "skill" && selected.level !== null && (
            <div className="mt-3">
              <LevelField
                label={`Nivel de ${nodeName(selected)}`}
                value={selected.level}
                min={1}
                max={Math.max(1, edit.skillMax(selected))}
                onCommit={(level) => edit.onSkillLevel(selected, level)}
              />
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

function NodeButton({ node, selected, onSelect }: { node: TraceNodeView; selected: boolean; onSelect: () => void }) {
  const shape = node.kind === "major" ? "rounded-[10px]" : "rounded-full";
  const tone =
    node.state === "active"
      ? "border-2 border-solid border-brass bg-hull-2 text-brass"
      : node.state === "locked"
        ? "border-2 border-dotted border-line-strong bg-void text-faint"
        : "border-2 border-dashed border-line-strong bg-void text-soft";
  const label =
    node.kind === "skill"
      ? `${nodeName(node)}: ${node.level === null ? "sin nivel guardado" : `nivel ${node.level}`}`
      : `${nodeName(node)}: ${STATE_TEXT[node.state].toLowerCase()}`;

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      onClick={onSelect}
      className={`grid size-12 place-items-center transition-colors hover:border-brass ${shape} ${tone} ${
        selected ? "ring-2 ring-ivory ring-offset-2 ring-offset-hull" : ""
      } ${FOCUS_RING}`}
    >
      {node.kind === "skill" ? (
        <span className="font-mono text-base font-semibold">{node.level ?? "–"}</span>
      ) : node.state === "locked" ? (
        <LockIcon className="size-[18px]" />
      ) : node.kind === "major" && node.trace.requiredPromotion > 0 && !node.trace.icon ? (
        <span className="font-mono text-xs font-semibold">A{node.trace.requiredPromotion}</span>
      ) : (
        <CatalogImage src={node.trace.icon} size={26} className="bg-transparent" />
      )}
    </button>
  );
}

"use client";

import { useId, useState, type ReactNode } from "react";
import { Chip } from "../../../core/components/filters/Chip";
import { ChipRow } from "../../../core/components/filters/ChipRow";
import { FOCUS_RING } from "../../../core/utils/ui";
import { visibleEnemyKeys, type EnemyFilter } from "../utils/enemy-grid";

interface EnemyGridItem {
  key: number;
  node: ReactNode;
  /** true si el enemigo aparece en algún mundo del Universo Simulado. */
  simulated?: boolean;
}

/**
 * Grilla de tarjetas de enemigos con "Ver todos (N)" / "Ver menos" y, si algún enemigo aparece en
 * el Universo Simulado, un filtro "Todos / Universo Simulado". Las tarjetas ya vienen renderizadas
 * desde el servidor (`items`); aquí solo se ocultan con `hidden` las que no pasan el filtro o el
 * límite de plegado, de modo que todas siguen en el HTML inicial.
 */
export function EnemyGrid({ items }: { items: EnemyGridItem[] }) {
  const [filter, setFilter] = useState<EnemyFilter>("all");
  const [expanded, setExpanded] = useState(false);
  const listId = useId();

  const simulatedCount = items.filter((item) => item.simulated).length;
  const showFilter = simulatedCount > 0;
  // Si no hay filtro visible, ignora cualquier valor residual.
  const activeFilter: EnemyFilter = showFilter ? filter : "all";
  const { visible, matching, collapsible } = visibleEnemyKeys(items, activeFilter, expanded);

  const changeFilter = (next: EnemyFilter) => {
    setFilter(next);
    setExpanded(false);
  };

  return (
    <>
      {showFilter && (
        <div className="mt-4">
          <ChipRow label="Filtrar enemigos" bleed={false}>
            <Chip
              pressed={activeFilter === "all"}
              onClick={() => changeFilter("all")}
              count={items.length}
            >
              Todos
            </Chip>
            <Chip
              pressed={activeFilter === "simulated"}
              onClick={() => changeFilter("simulated")}
              count={simulatedCount}
            >
              Universo Simulado
            </Chip>
          </ChipRow>
        </div>
      )}
      <ul
        id={listId}
        className="mt-5 grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {items.map(({ key, node }) => (
          <li key={key} hidden={!visible.has(key)} className="min-w-0">
            {node}
          </li>
        ))}
      </ul>
      {collapsible && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded((value) => !value)}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xs border border-line px-4 text-sm text-mute transition-colors hover:border-line-strong hover:text-ivory ${FOCUS_RING}`}
          >
            {expanded ? "Ver menos" : `Ver todos (${matching})`}
            <span
              aria-hidden="true"
              className={`inline-block text-xs motion-safe:transition-transform ${expanded ? "rotate-180" : ""}`}
            >
              ▾
            </span>
          </button>
        </div>
      )}
    </>
  );
}

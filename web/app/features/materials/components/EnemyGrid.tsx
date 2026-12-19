"use client";

import { useId, useState, type ReactNode } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";

/**
 * Con más enemigos que esto la lista se pliega. 12 es múltiplo de 1, 2 y 3 columnas (las de la
 * grilla), así que el último renglón visible siempre queda completo, sin huecos.
 */
export const COLLAPSED_COUNT = 12;

/**
 * Grilla de tarjetas de enemigos con "Ver todos (N)" / "Ver menos". Las tarjetas ya vienen
 * renderizadas desde el servidor (`items`); aquí solo se ocultan con `hidden` las que pasan del
 * límite, de modo que todas siguen en el HTML inicial.
 */
export function EnemyGrid({ items }: { items: { key: number; node: ReactNode }[] }) {
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const collapsible = items.length > COLLAPSED_COUNT;

  return (
    <>
      <ul
        id={listId}
        className="mt-5 grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {items.map(({ key, node }, i) => (
          <li
            key={key}
            hidden={collapsible && !expanded && i >= COLLAPSED_COUNT}
            className="min-w-0"
          >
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
            {expanded ? "Ver menos" : `Ver todos (${items.length})`}
            <span
              aria-hidden="true"
              className={`inline-block text-xs motion-safe:transition-transform${expanded ? "rotate-180" : ""}`}
            >
              ▾
            </span>
          </button>
        </div>
      )}
    </>
  );
}

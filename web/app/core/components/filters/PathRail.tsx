import type { CSSProperties } from "react";
import { PATHS, type PathId } from "../../utils/game.meta";
import { FOCUS_RING } from "../../utils/ui";
import { PathGlyph } from "../PathGlyph";

/** Nodo de vía: píldora en móvil, rombo con tooltip en escritorio. */
const NODE = `group relative inline-flex flex-none cursor-pointer items-center justify-center text-mute menu:size-[52px] max-menu:h-11 max-menu:gap-2.5 max-menu:rounded-full max-menu:border max-menu:border-line max-menu:pr-3.5 max-menu:pl-1.5 max-menu:transition-colors max-menu:hover:border-(--path) max-menu:hover:text-ivory max-menu:data-[active=true]:border-(--path) max-menu:data-[active=true]:bg-[color-mix(in_srgb,var(--path)_16%,transparent)] max-menu:data-[active=true]:text-ivory max-menu:data-[empty=true]:text-faint ${FOCUS_RING}`;

interface PathRailProps {
  value: PathId | null;
  onChange: (value: PathId | null) => void;
  /** Vías a mostrar, en el orden dado. */
  options: readonly PathId[];
  count: (value: PathId | "all") => number;
  label?: string;
  className?: string;
}

export function PathRail({
  value,
  onChange,
  options,
  count,
  label = "Filtrar por vía",
  className = "",
}: PathRailProps) {
  const nodes = [
    { id: "all" as const, label: "Todas", color: "var(--color-ivory)" },
    ...options.map((id) => ({ id, label: PATHS[id].label, color: PATHS[id].color })),
  ];

  return (
    <nav
      aria-label={label}
      className={`flex gap-2 overflow-x-auto px-0.5 pt-0.5 [scrollbar-width:thin] max-menu:pb-1 menu:sticky menu:top-5 menu:z-20 menu:flex-col menu:items-center menu:gap-3.5 menu:self-start menu:overflow-visible menu:p-0 ${className}`.trim()}
    >
      {nodes.map((node) => {
        const active = node.id === "all" ? value === null : value === node.id;
        const n = count(node.id);
        return (
          <button
            key={node.id}
            type="button"
            data-active={active}
            data-empty={n === 0 && !active}
            aria-pressed={active}
            onClick={() => onChange(node.id === "all" || value === node.id ? null : node.id)}
            style={{ "--path": node.color } as CSSProperties}
            className={NODE}
          >
            <span className="grid size-8 place-items-center group-data-[empty=true]:opacity-50 menu:size-[38px] menu:rotate-45 menu:border menu:border-line-strong menu:bg-hull menu:transition menu:group-hover:border-(--path) menu:group-data-[active=true]:border-(--path) menu:group-data-[active=true]:bg-[color-mix(in_srgb,var(--path)_22%,var(--color-hull))] menu:group-data-[active=true]:shadow-[0_0_16px_color-mix(in_srgb,var(--path)_45%,transparent)] menu:group-data-[empty=true]:border-line">
              <PathGlyph
                path={node.id}
                className="size-5 text-(--path) menu:-rotate-45"
              />
            </span>
            <span className="text-[13.5px] whitespace-nowrap menu:pointer-events-none menu:absolute menu:top-1/2 menu:left-[calc(100%+6px)] menu:z-10 menu:-translate-x-1 menu:-translate-y-1/2 menu:border menu:border-line-strong menu:bg-hull-2 menu:px-3 menu:py-1.5 menu:text-ivory menu:opacity-0 menu:transition menu:group-hover:translate-x-0 menu:group-hover:opacity-100 menu:group-focus-visible:translate-x-0 menu:group-focus-visible:opacity-100">
              {node.label}
              <small className="ml-1 text-xs text-mute group-data-[empty=true]:text-faint">
                {n}
              </small>
            </span>
          </button>
        );
      })}
    </nav>
  );
}

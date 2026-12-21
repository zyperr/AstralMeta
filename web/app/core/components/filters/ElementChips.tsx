import type { CSSProperties } from "react";
import { ELEMENT_ORDER, ELEMENTS, type ElementId } from "../../utils/game.meta";
import { Chip } from "./Chip";
import { ChipRow } from "./ChipRow";

interface ElementChipsProps {
  value: ElementId | null;
  onChange: (value: ElementId | null) => void;
  count: (value: ElementId | "all") => number;
  options?: readonly ElementId[];
  label?: string;
  /** Extiende la fila hasta el borde de la barra de filtros. Desactívalo dentro de un contenedor propio. */
  bleed?: boolean;
  className?: string;
}

export function ElementChips({
  value,
  onChange,
  count,
  options = ELEMENT_ORDER,
  label = "Filtrar por elemento",
  bleed = true,
  className,
}: ElementChipsProps) {
  return (
    <ChipRow label={label} bleed={bleed} className={className}>
      <Chip pressed={value === null} onClick={() => onChange(null)} count={count("all")}>
        Todos
      </Chip>
      {options.map((id) => (
        <Chip
          key={id}
          pressed={value === id}
          onClick={() => onChange(value === id ? null : id)}
          count={count(id)}
          empty={count(id) === 0}
          style={{ "--el": ELEMENTS[id].color } as CSSProperties}
        >
          <span aria-hidden="true" className="size-2.5 rounded-full bg-(--el)" />
          {ELEMENTS[id].label}
        </Chip>
      ))}
    </ChipRow>
  );
}

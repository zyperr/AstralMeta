import type { CSSProperties } from "react";
import { ELEMENTS, type ElementId } from "../../../core/utils/game.meta";
import type {
  EnemyFormSet,
  EnemyResistance,
  MaterialEnemy,
} from "../interfaces/material.interface";
import { ENEMY_RANK_LABEL } from "../utils/material.utils";

/** Piezas pequeñas compartidas por la tarjeta del enemigo y su diálogo de detalles. */

function percent(value: number): string {
  return `${Math.round(value * 100)} %`;
}

/** Resistencias que se muestran en los detalles (no se muestran si varían según la forma). */
export function visibleResistances(enemy: MaterialEnemy): EnemyResistance[] {
  return enemy.resistancesVary ? [] : enemy.resistances;
}

/** El enemigo tiene algo que mostrar en el diálogo de detalles. */
export function enemyHasDetails(enemy: MaterialEnemy): boolean {
  return (
    enemy.description.length > 0 ||
    visibleResistances(enemy).length > 0 ||
    enemy.formSets.length > 0 ||
    enemy.forms.length > 1 ||
    enemy.worlds.length > 0
  );
}

/** Etiqueta inclinada con el rango del enemigo; no dibuja nada si es un enemigo normal. */
export function RankBadge({ rank }: { rank: MaterialEnemy["rank"] }) {
  const label = ENEMY_RANK_LABEL[rank];
  if (!label) return null;
  return (
    <span className="slant inline-block flex-none bg-brass px-3 py-0.5 text-xs font-semibold text-void">
      {label}
    </span>
  );
}

/** Chip de un elemento: rombo del color del elemento más su nombre (no depende solo del color). */
function ElementChip({ id, value }: { id: ElementId; value?: number }) {
  return (
    <li
      style={{ "--el": ELEMENTS[id].color } as CSSProperties}
      className="inline-flex h-6 items-center gap-1.5 rounded-xs border border-line px-2 text-xs"
    >
      <span aria-hidden="true" className="size-2 flex-none rotate-45 bg-(--el)" />
      <span style={{ color: ELEMENTS[id].text }}>{ELEMENTS[id].label}</span>
      {value !== undefined && <span className="font-mono text-ivory">{percent(value)}</span>}
    </li>
  );
}

/** Lista de chips de elementos (un `ul` válido con `li` por chip). */
export function ElementChipList({
  ids,
  className = "",
}: {
  ids: ElementId[];
  className?: string;
}) {
  return (
    <ul className={`flex flex-wrap gap-1.5 ${className}`.trim()}>
      {ids.map((id) => (
        <ElementChip key={id} id={id} />
      ))}
    </ul>
  );
}

/** Resistencias como chips: rombo del elemento, su nombre y el porcentaje en monoespaciada. */
export function ResistanceList({ resistances }: { resistances: EnemyResistance[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {resistances.map(({ element, value }) => (
        <ElementChip key={element} id={element} value={value} />
      ))}
    </ul>
  );
}

/** Un conjunto de formas del enemigo con sus debilidades y resistencias propias. */
export function FormSetItem({
  set,
  showWeaknesses,
  showResistances,
}: {
  set: EnemyFormSet;
  showWeaknesses: boolean;
  showResistances: boolean;
}) {
  return (
    <li className="min-w-0 border-l border-line pl-3">
      <p className="break-words text-ivory">{set.forms.join(" · ")}</p>
      {showWeaknesses && (
        <div className="mt-2 grid gap-1">
          <span className="text-xs text-mute">Debilidades</span>
          {set.weaknesses.length > 0 ? (
            <ElementChipList ids={set.weaknesses} />
          ) : (
            <span className="text-xs text-mute">Sin debilidades registradas</span>
          )}
        </div>
      )}
      {showResistances && set.resistances.length > 0 && (
        <div className="mt-2 grid gap-1">
          <span className="text-xs text-mute">Resistencias</span>
          <ResistanceList resistances={set.resistances} />
        </div>
      )}
    </li>
  );
}

import type { MaterialEnemy } from "../interfaces/material.interface";
import { H2 } from "../utils/material.styles";
import { worldsLabel } from "../utils/material.utils";
import { EnemyDetailsDialog } from "./EnemyDetailsDialog";
import { EnemyGrid } from "./EnemyGrid";
import { EnemyPortrait } from "./EnemyPortrait";
import { ElementChipList, RankBadge, enemyHasDetails } from "./EnemyBits";
import { Card } from "./SectionCard";

/** Texto de la etiqueta del bloque de debilidades de la tarjeta. */
function weaknessesLabel(enemy: MaterialEnemy): string {
  if (enemy.weaknessesVary) {
    return enemy.weaknesses.length > 0
      ? "Debilidades comunes · varían según la forma"
      : "Debilidades · varían según la forma";
  }
  return enemy.weaknesses.length === 1 ? "Debilidad" : "Debilidades";
}

/**
 * Tarjeta de un enemigo con estructura fija para que todas midan lo mismo: encabezado (retrato y
 * nombre en 2 líneas reservadas), bloque de debilidades con alto para dos filas de chips y pie
 * anclado abajo con el rango y el botón "Detalles". Si algún enemigo de la lista aparece en el
 * Universo Simulado (`reserveWorldRow`), todas las tarjetas reservan una fila para los mundos.
 */
function EnemyCard({ enemy, reserveWorldRow }: { enemy: MaterialEnemy; reserveWorldRow: boolean }) {
  const label = weaknessesLabel(enemy);
  const worlds = worldsLabel(enemy.worlds);
  const hasWeaknesses = enemy.weaknesses.length > 0;

  return (
    <Card>
      <div className="flex min-w-0 items-center gap-3">
        <EnemyPortrait icon={enemy.icon} name={enemy.name} size={48} />
        <p
          title={enemy.name}
          className="line-clamp-2 min-h-[2lh] min-w-0 flex-1 font-body font-semibold break-words text-ivory"
        >
          {enemy.name}
        </p>
      </div>

      <div className="mt-3 mb-3 grid content-start gap-1.5">
        <p title={label} className="truncate text-xs text-mute">
          {label}
        </p>
        <div className="min-h-6">
          {hasWeaknesses ? (
            <ElementChipList ids={enemy.weaknesses} className="content-start" />
          ) : (
            <p className="text-xs leading-6 text-mute">
              {enemy.weaknessesVary ? "Mira los detalles" : "Sin debilidades registradas"}
            </p>
          )}
        </div>
      </div>

      {reserveWorldRow && (
        <div className="mb-3 min-h-5">
          {worlds && (
            <p
              title={`Universo Simulado · ${worlds}`}
              className="flex min-w-0 items-center gap-2 text-xs text-mute"
            >
              <span aria-hidden="true" className="size-1.5 flex-none rotate-45 bg-brass" />
              <span className="flex-none">Universo Simulado</span>
              <span className="min-w-0 truncate font-medium text-brass">{worlds}</span>
            </p>
          )}
        </div>
      )}

      <div className="mt-auto flex min-h-9 items-center justify-between border-t border-line pt-3">
        <span>
          <RankBadge rank={enemy.rank} />
        </span>
        {enemyHasDetails(enemy) && <EnemyDetailsDialog enemy={enemy} />}
      </div>
    </Card>
  );
}

/**
 * Enemigos que sueltan el material, en una grilla de hasta 3 columnas con tarjetas de igual alto.
 * Los detalles de cada enemigo se abren en un diálogo modal (EnemyDetailsDialog) para no deformar
 * la grilla; con más de 12 enemigos la lista se pliega (EnemyGrid), que también filtra los del Universo Simulado. No dibuja nada si no hay enemigos.
 */
export function MaterialEnemies({ enemies }: { enemies: MaterialEnemy[] }) {
  if (enemies.length === 0) return null;
  const reserveWorldRow = enemies.some((enemy) => enemy.worlds.length > 0);

  return (
    <section aria-labelledby="enemies-heading">
      <h2 id="enemies-heading" className={H2}>
        Enemigos que lo sueltan
        <span className="ml-2 align-middle font-mono text-base font-medium text-mute">
          {enemies.length}
        </span>
      </h2>
      <EnemyGrid
        items={enemies.map((enemy) => ({
          key: enemy.id,
          node: <EnemyCard enemy={enemy} reserveWorldRow={reserveWorldRow} />,
          simulated: enemy.worlds.length > 0,
        }))}
      />
    </section>
  );
}

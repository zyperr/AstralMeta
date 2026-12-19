import type { MaterialEnemy } from "../interfaces/material.interface";
import { ENEMY_RANK_LABEL } from "../utils/material.utils";
import { EnemyPortrait } from "./EnemyPortrait";
import { TreeDisclosure } from "./TreeDisclosure";

/**
 * Enemigos de un dominio en un menú plegable en árbol (TreeDisclosure), cerrado por defecto.
 * Cada fila muestra retrato, nombre y, si no es un enemigo normal, su rango. Las debilidades y
 * resistencias completas están en "Enemigos que lo sueltan". No dibuja nada si no hay enemigos.
 */
export function DomainEnemies({ enemies }: { enemies: MaterialEnemy[] }) {
  if (enemies.length === 0) return null;

  return (
    <TreeDisclosure label="Enemigos" count={enemies.length} rowCenter={18}>
      {enemies.map((enemy) => {
        const rankLabel = ENEMY_RANK_LABEL[enemy.rank];
        return (
          <li key={enemy.id} className="flex min-w-0 items-center gap-2">
            <EnemyPortrait icon={enemy.icon} name={enemy.name} size={28} />
            <span className="min-w-0 truncate text-sm text-ivory" title={enemy.name}>
              {enemy.name}
            </span>
            {rankLabel && <span className="flex-none text-xs text-brass">{rankLabel}</span>}
          </li>
        );
      })}
    </TreeDisclosure>
  );
}

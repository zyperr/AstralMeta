import type { CSSProperties, ReactNode } from "react";
import { ELEMENTS } from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type {
  EnemyResistance,
  MaterialDetail,
  MaterialDomain,
  MaterialEnemy,
} from "../interfaces/material.interface";
import { DOMAIN_LABEL, ENEMY_RANK_LABEL, worldLevelLabel } from "../utils/material.utils";
import { DifficultyPicker } from "./DifficultyPicker";
import { EnemyPortrait } from "./EnemyPortrait";

/** Línea de latón con rombo bajo los títulos (igual que PageHeader). */
const HEADING_RULE =
  "relative before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";
const H2 = `font-display text-2xl font-semibold pb-3 ${HEADING_RULE}`;

const PANEL = "border border-line bg-hull px-4 py-3";

/** Tarjeta con esquinas cortadas y borde de 1 px (el borde real se recortaría en las esquinas). */
function Card({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
      <div className="chamfer relative m-px min-w-0 bg-hull p-4">{children}</div>
    </div>
  );
}

function percent(value: number): string {
  return `${Math.round(value * 100)} %`;
}

function resistancesLabel(resistances: EnemyResistance[]): string {
  return resistances
    .map(({ element, value }) => `${ELEMENTS[element].label} ${percent(value)}`)
    .join(", ");
}

function DomainCard({ domain }: { domain: MaterialDomain }) {
  const { name, locations, stages, varies, staminaPerWave } = domain;
  return (
    <Card>
      <p className="font-body font-semibold break-words text-ivory">{name}</p>

      {locations.length > 0 && (
        <div className="mt-2">
          <p className="text-xs tracking-wide text-mute uppercase">Ubicaciones</p>
          <ul className="mt-1 grid gap-0.5 text-sm">
            {locations.map((location) => (
              <li key={`${location.world}-${location.area}`} className="min-w-0 break-words">
                <span className="text-mute">{location.world}</span>
                <span aria-hidden="true" className="text-faint">
                  {" · "}
                </span>
                <span className="sr-only">, </span>
                <span className="text-soft">{location.area}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {varies && (
        <p className="mt-2 text-xs text-mute">
          Las dificultades pueden variar según la ubicación.
        </p>
      )}

      <div className="mt-4 border-t border-line pt-4">
        {stages.length > 0 ? (
          <DifficultyPicker stages={stages} staminaPerWave={staminaPerWave} domainName={name} />
        ) : (
          <p className="font-mono text-sm text-brass">
            {worldLevelLabel(domain.minWorldLevel, domain.maxWorldLevel)}
          </p>
        )}
      </div>
    </Card>
  );
}

function EnemyItem({ enemy }: { enemy: MaterialEnemy }) {
  const rankLabel = ENEMY_RANK_LABEL[enemy.rank];
  const hasDetails = enemy.description.length > 0 || enemy.resistances.length > 0;

  return (
    <li className={PANEL}>
      <div className="flex min-w-0 items-start gap-3">
        <EnemyPortrait icon={enemy.icon} name={enemy.name} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="min-w-0 font-body font-semibold break-words text-ivory">{enemy.name}</p>
            {rankLabel && (
              <span className="slant bg-brass px-3 py-0.5 text-xs font-semibold text-void">
                {rankLabel}
              </span>
            )}
          </div>

          {enemy.weaknesses.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-mute">
                {enemy.weaknesses.length > 1 ? "Debilidades:" : "Debilidad:"}
              </span>
              <ul className="contents">
                {enemy.weaknesses.map((id) => (
                  <li
                    key={id}
                    style={{ "--el": ELEMENTS[id].color } as CSSProperties}
                    className="inline-flex items-center gap-1.5 rounded-xs border border-line px-2 py-0.5 text-xs"
                  >
                    <span aria-hidden="true" className="size-2 rotate-45 bg-(--el)" />
                    <span style={{ color: ELEMENTS[id].text }}>{ELEMENTS[id].label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {hasDetails && (
        <details className="group mt-3 border-t border-line pt-2">
          <summary
            className={`flex min-h-9 cursor-pointer items-center gap-1.5 text-sm text-mute select-none hover:text-ivory ${FOCUS_RING}`}
          >
            <span
              aria-hidden="true"
              className="inline-block transition-transform group-open:rotate-90"
            >
              ▸
            </span>
            Detalles
          </summary>
          <div className="mt-2 grid gap-2 text-sm">
            {enemy.description.map((paragraph, i) => (
              <p key={i} className="break-words text-soft">
                {paragraph}
              </p>
            ))}
            {enemy.resistances.length > 0 && (
              <p className="break-words text-mute">
                Resistencias: {resistancesLabel(enemy.resistances)}
              </p>
            )}
          </div>
        </details>
      )}
    </li>
  );
}

/**
 * Fuentes del material: dominios (por tipo), enemigos y, si no hay ninguno de los dos,
 * el texto "comeFrom" que trae el juego. Cada sección se oculta si no tiene datos.
 */
export function MaterialSources({ material }: { material: MaterialDetail }) {
  const { domainGroups, enemies, comeFrom } = material;
  const hasDomains = domainGroups.length > 0;
  const hasEnemies = enemies.length > 0;
  const showComeFrom = !hasDomains && !hasEnemies && comeFrom.length > 0;

  return (
    <>
      {hasDomains && (
        <section aria-labelledby="domains-heading">
          <h2 id="domains-heading" className={H2}>
            Dónde conseguirlo
          </h2>
          <div className="mt-5 grid gap-5">
            {domainGroups.map(({ type, domains }) => (
              <div key={type}>
                <h3 className="font-body text-lg font-semibold text-ivory">
                  {DOMAIN_LABEL[type]}
                </h3>
                <ul className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-3">
                  {domains.map((domain) => (
                    <li key={domain.key} className="min-w-0">
                      <DomainCard domain={domain} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {hasEnemies && (
        <section aria-labelledby="enemies-heading" className={hasDomains ? "mt-10" : ""}>
          <h2 id="enemies-heading" className={H2}>
            Enemigos que lo sueltan
          </h2>
          <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-2">
            {enemies.map((enemy) => (
              <EnemyItem key={enemy.id} enemy={enemy} />
            ))}
          </ul>
        </section>
      )}

      {showComeFrom && (
        <section aria-labelledby="comefrom-heading">
          <h2 id="comefrom-heading" className={H2}>
            Dónde conseguirlo
          </h2>
          <ul className="mt-5 grid gap-2">
            {comeFrom.map((source, i) => (
              <li key={`${source}-${i}`} className={`${PANEL} text-soft`}>
                {source}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

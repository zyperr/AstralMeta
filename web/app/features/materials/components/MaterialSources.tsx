import type { MaterialDetail } from "../interfaces/material.interface";
import { DOMAIN_LABEL, worldLevelLabel } from "../utils/material.utils";

/** Línea de latón con rombo bajo los títulos (igual que PageHeader). */
const HEADING_RULE =
  "relative before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";
const H2 = `font-display text-2xl font-semibold pb-3 ${HEADING_RULE}`;

const PANEL = "border border-line bg-hull px-4 py-3";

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
                <ul className="mt-2 grid gap-2">
                  {domains.map((domain) => (
                    <li key={domain.id} className={PANEL}>
                      <p className="text-soft">{domain.name}</p>
                      {domain.location && (
                        <p className="text-sm text-mute">{domain.location}</p>
                      )}
                      <p className="mt-0.5 font-mono text-sm text-brass">
                        {worldLevelLabel(domain.minWorldLevel, domain.maxWorldLevel)}
                      </p>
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
          <ul className="mt-5 grid gap-2 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
            {enemies.map((enemy) => (
              <li key={enemy.id} className={`${PANEL} text-soft`}>
                {enemy.name}
              </li>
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

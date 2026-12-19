import type {
  DomainType,
  MaterialDetail,
  MaterialDomain,
} from "../interfaces/material.interface";
import { H2, PANEL } from "../utils/material.styles";
import {
  DOMAIN_LABEL,
  DOMAINS_WITHOUT_WORLD_LEVEL,
  domainShortName,
  worldLevelLabel,
} from "../utils/material.utils";
import { DifficultyPicker } from "./DifficultyPicker";
import { DomainEnemies } from "./DomainEnemies";
import { EnemyPortrait } from "./EnemyPortrait";
import { Card } from "./SectionCard";
import { TreeDisclosure } from "./TreeDisclosure";

function LocationText({ location }: { location: MaterialDomain["locations"][number] }) {
  return (
    <>
      <span className="text-mute">{location.world}</span>
      <span aria-hidden="true" className="text-faint">
        {" · "}
      </span>
      <span className="sr-only">, </span>
      <span className="text-soft">{location.area}</span>
    </>
  );
}

function DomainCard({ type, domain }: { type: DomainType; domain: MaterialDomain }) {
  const { name, icon, enemies, locations, stages, varies, staminaPerWave, droppingEnemies } = domain;
  const isSimulatedUniverse = type === "SIMULATED_UNIVERSE";
  const hideWorldLevel = DOMAINS_WITHOUT_WORLD_LEVEL.includes(type);
  const showFooter = stages.length > 0 || !hideWorldLevel;
  const single = locations.length === 1 ? locations[0] : null;

  return (
    <Card>
      <div className="flex items-center gap-3">
        {icon && <EnemyPortrait icon={icon} name={name} size={48} />}
        <p
          className="min-w-0 flex-1 min-h-[2lh] font-body font-semibold break-words text-ivory line-clamp-2"
          title={name}
        >
          {domainShortName(name)}
        </p>
      </div>

      <div className="mt-3 grid gap-2">
        {single && (
          <div className="min-w-0">
            <p className="text-xs tracking-wide text-mute uppercase">Ubicación</p>
            <p
              className="mt-0.5 truncate text-sm"
              title={`${single.world} · ${single.area}`}
            >
              <LocationText location={single} />
            </p>
          </div>
        )}
        {locations.length > 1 && (
          <TreeDisclosure label="Ubicaciones" count={locations.length}>
            {locations.map((location) => (
              <li
                key={`${location.world}-${location.area}`}
                className="min-w-0 text-sm break-words"
              >
                <LocationText location={location} />
              </li>
            ))}
          </TreeDisclosure>
        )}

        {varies && (
          <p className="text-xs text-mute">Las dificultades pueden variar según la ubicación.</p>
        )}

        {isSimulatedUniverse ? (
          droppingEnemies > 0 && (
            <p className="text-xs text-mute">
              {droppingEnemies === 1
                ? "1 enemigo lo suelta aquí"
                : `${droppingEnemies} enemigos lo sueltan aquí`}
            </p>
          )
        ) : (
          <DomainEnemies enemies={enemies} />
        )}
      </div>

      {showFooter && (
        <div className="mt-auto pt-4">
          <div className="border-t border-line pt-4">
            {stages.length > 0 ? (
              <DifficultyPicker
                stages={stages}
                staminaPerWave={staminaPerWave}
                domainName={name}
              />
            ) : (
              <p className="font-mono text-sm text-brass">
                {worldLevelLabel(domain.minWorldLevel, domain.maxWorldLevel)}
              </p>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

/**
 * Fuentes del material: dominios (por tipo) y, si no hay dominios ni enemigos, el texto
 * "comeFrom" que trae el juego. Los enemigos van en MaterialEnemies. Cada sección se oculta
 * si no tiene datos.
 */
export function MaterialSources({ material }: { material: MaterialDetail }) {
  const { domainGroups, enemies, comeFrom } = material;
  const hasDomains = domainGroups.length > 0;
  const totalDomains = domainGroups.reduce((sum, group) => sum + group.domains.length, 0);
  const showComeFrom = !hasDomains && enemies.length === 0 && comeFrom.length > 0;

  return (
    <>
      {hasDomains && (
        <section aria-labelledby="domains-heading">
          <h2 id="domains-heading" className={H2}>
            Dónde conseguirlo
            <span className="ml-2 align-middle font-mono text-base font-medium text-mute">
              {totalDomains}
            </span>
          </h2>
          <div className="mt-5 grid gap-5">
            {domainGroups.map(({ type, domains }) => (
              <div key={type}>
                <h3 className="font-body text-lg font-semibold text-ivory">
                  {DOMAIN_LABEL[type]}
                  <span className="ml-2 align-middle font-mono text-sm font-medium text-mute">
                    {domains.length}
                  </span>
                </h3>
                <ul className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {domains.map((domain) => (
                    <li key={domain.key} className="min-w-0">
                      <DomainCard type={type} domain={domain} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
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

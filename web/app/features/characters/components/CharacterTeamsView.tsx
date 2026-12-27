import type { ReactNode } from "react";
import type { CharacterTeams, TeamGroupId } from "../interfaces/character-teams.interface";
import {
  defaultGroupId,
  formatBonus,
  formatCount,
  formatDate,
} from "../utils/character.teams";
import { formatNumber } from "../utils/character.builds";
import { PastPhaseNotice } from "./PastPhaseNotice";
import { TeamGroupPanel } from "./TeamGroupPanel";
import { TeamGroupSwitcher } from "./TeamGroupSwitcher";

interface CharacterTeamsViewProps {
  teams: CharacterTeams;
  characterId: number;
  characterName: string;
  /** Hoy según el servidor, AAAA-MM-DD (en UTC). */
  today: string;
}

/** Línea de latón con rombo bajo los títulos (igual que la página [id]). */
const HEADING_RULE =
  "relative before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";
const H2 = `font-display text-2xl font-semibold pb-3 ${HEADING_RULE}`;

const SOURCE_URL = "https://github.com/LvlUrArti/MocStats";

function Credit() {
  return (
    <p className="mt-8 text-sm text-mute">
      Datos de{" "}
      <a
        href={SOURCE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center text-brass underline underline-offset-2 hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brass"
      >
        LvlUrArti (MocStats)
        <span className="sr-only"> (se abre en una pestaña nueva)</span>
      </a>
      .
    </p>
  );
}

/** Sección completa "Equipos y sinergias" lista para montar en la ficha, a partir del modelo. */
export function CharacterTeamsView({ teams, characterId, characterName, today }: CharacterTeamsViewProps) {
  const { snapshot, playStats } = teams;

  const panels = Object.fromEntries(
    teams.groups.map((group) => [
      group.id,
      <TeamGroupPanel key={group.id} group={group} characterId={characterId} characterName={characterName} />,
    ]),
  ) as Record<TeamGroupId, ReactNode>;

  return (
    <section className="mt-10" aria-labelledby="teams-heading">
      <h2 id="teams-heading" className={H2}>
        Equipos y sinergias
      </h2>

      <div className="mt-5">
        {snapshot && (
          <div className="text-sm text-soft">
            {snapshot.phase && (
              <p>
                Fase <span className="text-ivory">{snapshot.phase.name}</span> (
                {formatDate(snapshot.phase.start)} al {formatDate(snapshot.phase.end)})
              </p>
            )}
            <p className="mt-1">
              Datos del <span className="font-mono text-ivory">{formatDate(snapshot.collectedAt)}</span> ·{" "}
              <span className="font-mono text-ivory">{formatCount(snapshot.players)}</span> jugadores
            </p>
            {snapshot.phase && (
              <PastPhaseNotice phaseEnd={snapshot.phase.end} serverToday={today} />
            )}
          </div>
        )}

        {teams.hasData ? (
          <div className="mt-6">
            <TeamGroupSwitcher
              characterName={characterName}
              groups={teams.groups.map(({ id, hasData }) => ({ id, hasData }))}
              initial={defaultGroupId(teams.groups)}
              panels={panels}
            />

            {playStats && (
              <div className="mt-8">
                <h3 className="font-body text-lg font-semibold">Cómo se suele jugar</h3>
                <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
                  {playStats.speed !== null && (
                    <div>
                      <dt className="text-xs text-mute">Velocidad habitual</dt>
                      <dd className="font-mono text-xl font-medium text-ivory">{formatNumber(playStats.speed)}</dd>
                    </div>
                  )}
                  {playStats.energyRegen !== null && (
                    <div>
                      <dt className="text-xs text-mute">Recuperación de energía habitual</dt>
                      <dd className="font-mono text-xl font-medium text-ivory">{formatBonus(playStats.energyRegen)}</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-2 max-w-prose text-sm text-mute">
                  Es lo habitual entre los jugadores de la muestra, no un requisito: la fuente no dice
                  cuánto hace falta.
                  {playStats.energyRegen !== null &&
                    " La recuperación de energía es lo que se suma a la base de 100%."}
                </p>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-6 border border-dashed border-line-strong bg-hull/50 p-5 text-soft">
            No hay suficientes partidas de este personaje en la Memoria del Caos.
          </p>
        )}

        {snapshot && <Credit />}
      </div>
    </section>
  );
}


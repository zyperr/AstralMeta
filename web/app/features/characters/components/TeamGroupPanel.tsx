import { formatCount, formatPercent, formatRounds } from "../utils/character.teams";
import type { TeamGroup } from "../interfaces/character-teams.interface";
import { TeamMemberLink } from "./TeamMemberLink";

interface TeamGroupPanelProps {
  group: TeamGroup;
  characterId: number;
  characterName: string;
}

const CARD = "border border-line bg-hull p-2.5 sm:p-3.5";
const DT = "text-xs text-mute";
const DD = "font-mono text-sm font-medium text-ivory";

function Value({ rounds }: { rounds: number | null }) {
  return (
    <span className={rounds === null ? "font-body text-sm font-normal text-mute" : undefined}>
      {formatRounds(rounds)}
    </span>
  );
}

/** Equipos más usados y mejores compañeros de un grupo de eidolones. */
export function TeamGroupPanel({ group, characterId, characterName }: TeamGroupPanelProps) {
  if (!group.hasData) {
    return (
      <p className="border border-dashed border-line-strong bg-hull/50 p-5 text-soft">
        No hay suficientes partidas con este grupo de eidolones. Prueba con otro grupo.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      {group.teams.length > 0 && (
        <div>
          <h3 className="font-body text-lg font-semibold">Equipos más usados</h3>
          <p className="mt-1 max-w-prose text-sm text-mute">
            Uso: porcentaje de los jugadores de la muestra que usó ese equipo. En las rondas
            promedio, menos es mejor.
          </p>
          <ol className="mt-3 grid gap-3">
            {group.teams.map((team, index) => (
              <li key={index} className={`${CARD} sm:flex sm:items-center sm:justify-between sm:gap-6`}>
                <ul className="grid grid-cols-4 gap-1.5 sm:w-[24rem] sm:gap-3">
                  {team.members.map((member, slot) => (
                    <li key={slot} className="min-w-0">
                      <TeamMemberLink member={member} currentId={characterId} size="fluid" />
                    </li>
                  ))}
                </ul>
                <dl className="mt-3 flex gap-x-8 border-t border-line pt-2.5 sm:mt-0 sm:border-t-0 sm:pt-0">
                  <div>
                    <dt className={DT}>Uso</dt>
                    <dd className={DD}>{formatPercent(team.usage)}</dd>
                  </div>
                  <div>
                    <dt className={DT}>Rondas promedio</dt>
                    <dd className={DD}>
                      <Value rounds={team.avgRounds} />
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
        </div>
      )}

      {group.partners.length > 0 && (
        <div>
          <h3 className="font-body text-lg font-semibold">Mejores compañeros</h3>
          <p className="mt-1 max-w-prose text-sm text-mute">
            En qué porcentaje de los equipos de {characterName} aparece cada compañero y qué
            rondas logran juntos.
          </p>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {group.partners.map((partner) => (
              <li key={partner.member.id} className={CARD}>
                <TeamMemberLink member={partner.member} currentId={characterId} size="fixed" />
                <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
                  <div>
                    <dt className={DT}>Aparece en</dt>
                    <dd className="text-sm text-ivory">
                      <span className="font-mono font-medium">{formatPercent(partner.rate)}</span> de sus equipos
                    </dd>
                  </div>
                  <div>
                    <dt className={DT}>Rondas juntos</dt>
                    <dd className={DD}>
                      <Value rounds={partner.avgRounds} />
                    </dd>
                  </div>
                  <div>
                    <dt className={DT}>Usos</dt>
                    <dd className={DD}>{formatCount(partner.uses)}</dd>
                  </div>
                </dl>
                <span aria-hidden="true" className="mt-2.5 block h-0.5 bg-line">
                  <span
                    className="block h-full bg-brass"
                    style={{ width: `${Math.min(100, Math.max(0, partner.rate))}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

import type { ReactNode } from "react";
import { GameText } from "../../../core/components/GameText";
import { LockIcon } from "./GameIcons";
import { OkIcon } from "../../../core/components/StatusIcons";
import { Stars } from "../../../core/components/Stars";
import { gameTextToPlain } from "../../../core/utils/game-text";
import type {
  CharacterCatalog,
  PlayerCharacter,
  PlayerLightCone,
  PlayerRelic,
  PlayerStat,
} from "../interfaces/player-character.interface";
import { upgradesText } from "../utils/player-character.utils";
import { formatStatValue, statLabel } from "../utils/stat-format";
import { buildTraceTree } from "../utils/trace-tree";
import { CatalogImage } from "./CatalogImage";
import { TraceTree } from "./TraceTree";

const NO_DATA = "Sin datos todavía";
const ROW = "flex items-center gap-3 border border-line bg-hull px-3 py-2.5";

/** Un stat con su valor como el juego. Sin datos del catálogo lo dice, con el id: no inventa ni el nombre ni el número. */
function StatLine({ stat, note }: { stat: PlayerStat; note?: string }) {
  const label = stat.noData ? null : statLabel({ property: stat.property, name: stat.name });
  const value = stat.noData ? null : formatStatValue(stat);
  return (
    <li className={ROW}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-tight font-semibold">{label ?? NO_DATA}</span>
        {(note || label === null) && (
          <span className="block text-xs text-mute">{label === null ? `Afijo ${stat.affixId}` : note}</span>
        )}
      </span>
      <span className="font-mono text-[17px] font-semibold text-brass">{value ?? "—"}</span>
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="font-body text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function NoDataNote({ children }: { children: ReactNode }) {
  return (
    <p className="border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm leading-normal text-ivory">{children}</p>
  );
}

export function RelicPanel({ relic }: { relic: PlayerRelic | undefined }) {
  if (!relic) {
    return <p className="text-[15px] text-soft">Esta ranura está vacía en lo que guardamos.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <CatalogImage src={relic.icon} size={56} className="border border-line" />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] leading-tight font-semibold break-words">{relic.set?.name ?? NO_DATA}</p>
          <p className="text-sm text-mute break-words">{relic.name ?? `Pieza ${relic.id}`}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-soft">
            {relic.set && <span>{relic.set.isPlanar ? "Ornamento planar" : "Reliquia de caverna"}</span>}
            {relic.rarity !== null && <Stars count={relic.rarity} size={12} className="text-gold" />}
            <span className="font-mono text-brass">+{relic.level}</span>
          </p>
        </div>
      </div>
      {relic.noData && (
        <NoDataNote>
          AstralMeta todavía no tiene esta pieza (id {relic.id}). Mostramos lo que guardamos de ella.
        </NoDataNote>
      )}

      <Section title="Stat principal">
        <ul className="flex flex-col gap-2">
          <StatLine stat={relic.main} />
        </ul>
      </Section>

      <Section title="Substats">
        {relic.subs.length === 0 ? (
          <p className="text-[15px] text-soft">Sin substats guardados.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {relic.subs.map((sub) => (
              <StatLine
                key={sub.affixId}
                stat={sub}
                note={upgradesText(sub.count)}
              />
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

export function ConePanel({ cone }: { cone: PlayerLightCone | null }) {
  if (!cone) return <p className="text-[15px] text-soft">Sin cono de luz en lo que guardamos.</p>;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <CatalogImage src={cone.icon} size={56} className="border border-line" />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] leading-tight font-semibold break-words">{cone.name ?? NO_DATA}</p>
          {cone.rarity !== null && <Stars count={cone.rarity} size={13} className="mt-1 text-gold" />}
        </div>
      </div>
      {cone.noData && (
        <NoDataNote>AstralMeta todavía no tiene este cono de luz (id {cone.id}). Mostramos lo que guardamos de él.</NoDataNote>
      )}
      <dl className="flex flex-col border border-line bg-hull px-3">
        {[
          ["Nivel", cone.level],
          ["Ascensión", cone.promotion],
          ["Superposición", `S${cone.superimposition}`],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-b border-line py-2.5 last:border-b-0">
            <dt className="text-sm text-mute">{label}</dt>
            <dd className="font-mono font-semibold text-brass">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function EidolonPanel({ character, catalog }: { character: PlayerCharacter; catalog: CharacterCatalog | null }) {
  const name = character.name ?? NO_DATA;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-mute">
        {character.eidolon === 0 ? "Sin Eidolones activos." : `Eidolón ${character.eidolon} de 6 activo.`}
      </p>
      {!catalog || catalog.eidolons.length === 0 ? (
        <NoDataNote>No pudimos cargar los textos de los Eidolones ahora. Lo que guardamos es el nivel: E{character.eidolon}.</NoDataNote>
      ) : null}
      <ol className="flex flex-col gap-2.5">
        {Array.from({ length: 6 }, (_, index) => index + 1).map((rank) => {
          const active = character.eidolon >= rank;
          const text = catalog?.eidolons.find((e) => e.rank === rank);
          return (
            <li key={rank} className={`${ROW} items-start`}>
              <span
                className={`grid size-10 shrink-0 place-items-center border font-mono text-sm font-semibold ${
                  active ? "border-brass bg-brass text-void" : "border-line-strong text-mute"
                }`}
              >
                <span className="sr-only">Eidolón {rank}</span>
                <span aria-hidden="true">E{rank}</span>
              </span>
              <span className="min-w-0 flex-1">
                {text && (
                  <span className="block text-[15px] leading-tight font-semibold break-words">
                    {gameTextToPlain(text.name, { gender: character.gender })}
                  </span>
                )}
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-soft">
                  {active ? <OkIcon className="size-3.5 text-brass" /> : <LockIcon className="size-3.5 text-faint" />}
                  {active ? "Activo" : "Sin activar"}
                </span>
                {text && (
                  <GameText
                    desc={text.desc}
                    params={text.params}
                    gender={character.gender}
                    protectedTerms={[name]}
                    className="mt-2 text-sm leading-normal text-soft"
                  />
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function TracesPanel({ character, catalog }: { character: PlayerCharacter; catalog: CharacterCatalog | null }) {
  const tree = catalog ? buildTraceTree(catalog.traces, character.traces, character.promotion) : null;
  if (!tree || tree.nodes.length === 0) {
    return (
      <NoDataNote>
        No pudimos cargar el árbol de trazas de este personaje ahora. Guardamos {character.traces.length}{" "}
        {character.traces.length === 1 ? "traza" : "trazas"}.
      </NoDataNote>
    );
  }
  return <TraceTree tree={tree} gender={character.gender} characterName={character.name ?? NO_DATA} />;
}

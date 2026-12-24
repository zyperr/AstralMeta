import Image from "next/image";
import { GameText } from "../../../core/components/GameText";
import { gameTextToPlain, type Gender } from "../../../core/utils/game-text";
import type { CharacterTraces as Traces } from "../interfaces/character.interface";
import { formatTraceTotal } from "../utils/character.traces";

interface CharacterTracesProps {
  traces: Traces;
  characterName: string;
  /** Género del Trazacaminos para {F#…}{M#…}; por defecto "male". */
  gender?: Gender;
}

/** Los rastros mayores en detalle y los bonus menores sumados por propiedad. */
export function CharacterTraces({ traces, characterName, gender = "male" }: CharacterTracesProps) {
  const { major, bonuses, minorCount } = traces;

  return (
    <>
      {major.length > 0 && (
        <ul className="grid gap-4 lg:grid-cols-3">
          {major.map((trace) => (
            <li key={trace.id} className="relative min-w-0 [--cut:14px]">
              <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
              <div className="chamfer relative m-px h-[calc(100%-2px)] bg-hull p-4 sm:p-5">
                <div className="flex items-start gap-3 sm:gap-4">
                  <div
                    aria-hidden="true"
                    className="relative size-12 flex-none overflow-hidden rounded-xs bg-void/60"
                  >
                    {trace.icon && (
                      <Image
                        src={trace.icon}
                        alt=""
                        width={48}
                        height={48}
                        sizes="48px"
                        className="size-12 object-contain"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-body text-lg font-semibold break-words text-ivory">
                      {gameTextToPlain(trace.name, { gender })}
                    </h3>
                    {trace.requiredAscension !== null && (
                      <p className="text-xs text-mute">
                        Se desbloquea en la ascensión {trace.requiredAscension}
                      </p>
                    )}
                  </div>
                </div>
                <GameText
                  desc={trace.desc}
                  params={trace.params}
                  gender={gender}
                  protectedTerms={[characterName]}
                  className="mt-3 leading-relaxed text-soft"
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {bonuses.length > 0 && (
        <div className="relative min-w-0 [--cut:14px]">
          <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
          <div className="chamfer relative m-px bg-hull p-4 sm:p-5">
            <h3 className="font-body text-lg font-semibold text-ivory">Bonus menores</h3>
            <p className="mt-1 text-xs text-mute">
              {minorCount === 1
                ? "Suma con el rastro menor desbloqueado."
                : `Suma con los ${minorCount} rastros menores desbloqueados.`}
            </p>
            <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
              {bonuses.map((bonus) => (
                <li key={bonus.type} className="flex min-w-0 items-center gap-3">
                  <span aria-hidden="true" className="size-8 flex-none rounded-xs bg-void/60">
                    {bonus.icon && (
                      <Image
                        src={bonus.icon}
                        alt=""
                        width={32}
                        height={32}
                        sizes="32px"
                        className="size-8 object-contain"
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1 break-words text-soft">{bonus.label}</span>
                  <span className="flex-none font-mono text-sm font-medium text-brass">
                    {formatTraceTotal(bonus)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

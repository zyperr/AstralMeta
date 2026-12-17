import Image from "next/image";
import { GameText } from "../../../core/components/GameText";
import { gameTextToPlain, type Gender } from "../../../core/utils/game-text";
import type { CharacterEidolon } from "../interfaces/character.interface";

interface CharacterEidolonsProps {
  eidolons: CharacterEidolon[];
  characterName: string;
  /** Género del Trazacaminos para {F#…}{M#…}; por defecto "male". */
  gender?: Gender;
}

/** Los seis eidolones del personaje con su descripción completa. */
export function CharacterEidolons({
  eidolons,
  characterName,
  gender = "male",
}: CharacterEidolonsProps) {
  if (eidolons.length === 0) return null;

  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {eidolons.map((eidolon) => {
        const name = gameTextToPlain(eidolon.name, { gender });
        return (
          <li key={eidolon.id} className="relative [--cut:14px]">
            <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
            <div className="chamfer relative m-px h-[calc(100%-2px)] bg-hull p-4 sm:p-5">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className="relative size-12 flex-none overflow-hidden rounded-xs bg-void/60">
                  {eidolon.icon && (
                    <Image
                      src={eidolon.icon}
                      alt={`Icono del eidolón ${eidolon.rank} de ${characterName}: ${name}`}
                      width={48}
                      height={48}
                      sizes="48px"
                      className="size-12 object-contain"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs font-medium tracking-wide text-brass uppercase">
                    <span className="sr-only">Eidolón </span>
                    <span aria-hidden="true">E</span>
                    {eidolon.rank}
                  </p>
                  <h3 className="font-body text-lg font-semibold text-ivory">{name}</h3>
                </div>
              </div>
              <GameText
                desc={eidolon.desc}
                params={eidolon.params}
                gender={gender}
                protectedTerms={[characterName]}
                className="mt-3 leading-relaxed text-soft"
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

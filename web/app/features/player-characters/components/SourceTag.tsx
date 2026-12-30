import type { DataSource } from "../interfaces/player-character.interface";
import { LinkIcon, PenIcon } from "./GameIcons";
import { LocalTime } from "./LocalTime";

/** Etiqueta inclinada del origen de los datos (R32): "Enka · 30 dic" o "A mano · 27 dic". */
export function SourceTag({ source, updatedAt }: { source: DataSource; updatedAt: string | null }) {
  const fromEnka = source === "enka";
  return (
    <span
      className={`slant inline-flex items-center gap-1.5 px-3.5 py-[7px] text-xs leading-none font-semibold whitespace-nowrap ${
        fromEnka ? "bg-brass text-void" : "bg-hull-2 text-ivory"
      }`}
    >
      {fromEnka ? <LinkIcon className="size-3.5" /> : <PenIcon className="size-3.5" />}
      <span>
        {fromEnka ? "Enka" : "A mano"}
        {updatedAt && (
          <>
            {" · "}
            <LocalTime iso={updatedAt} />
          </>
        )}
      </span>
    </span>
  );
}

import { LINK_CLASS } from "../../../core/utils/form-ui";
import { ExternalIcon, LinkIcon } from "./GameIcons";

const ENKA_URL = "https://enka.network";

/** R26: de dónde vienen los datos del juego. */
export function EnkaCredit() {
  return (
    <a
      href={ENKA_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`${LINK_CLASS} inline-flex min-h-12 items-center gap-2 self-start text-sm`}
    >
      <LinkIcon className="size-4" />
      Datos del juego: Enka.Network
      <span className="sr-only"> (se abre en otra pestaña)</span>
      <ExternalIcon className="size-3.5" />
    </a>
  );
}

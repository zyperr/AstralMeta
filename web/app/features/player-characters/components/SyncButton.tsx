"use client";

import { useNow } from "../../../core/hooks/useNow";
import { Spinner } from "../../../core/components/StatusIcons";
import { SECONDARY_BUTTON } from "../../../core/utils/form-ui";
import { countdownText, secondsUntil } from "../utils/player-character.utils";
import { ClockIcon, SyncIcon } from "./GameIcons";

/** Segundos que faltan hasta `waitUntil` (0 si no hay espera). Se actualiza una vez por segundo. */
export function useWaitSeconds(waitUntil: string | null): number {
  return secondsUntil(waitUntil, useNow());
}

interface SyncButtonProps {
  /** Hasta cuándo no se puede sincronizar (ISO). */
  waitUntil: string | null;
  pending: boolean;
  onSync: () => void;
  /** Id del texto de ayuda de abajo, para `aria-describedby`. */
  hintId: string;
}

/**
 * "Sincronizar" con la cuenta regresiva (R13). Durante la espera usa `aria-disabled` y no `disabled`:
 * el botón no pierde el foco ni desaparece para un lector de pantalla. La cuenta no va en una región
 * `aria-live` (la leería cada segundo): solo se lee si la persona llega al botón.
 */
export function SyncButton({ waitUntil, pending, onSync, hintId }: SyncButtonProps) {
  const left = useWaitSeconds(waitUntil);
  const blocked = left > 0 || pending;

  return (
    <button
      type="button"
      aria-disabled={blocked}
      aria-busy={pending}
      aria-describedby={hintId}
      onClick={() => {
        if (!blocked) onSync();
      }}
      className={`${SECONDARY_BUTTON} aria-disabled:cursor-not-allowed aria-disabled:border-line aria-disabled:text-mute aria-disabled:hover:text-mute`}
    >
      {pending ? <Spinner /> : <SyncIcon />}
      {pending ? "Sincronizando…" : "Sincronizar"}
      {!pending && left > 0 && (
        <span className="ml-1 border-l border-line-strong pl-2.5 font-mono text-[13px] font-medium">
          en{" "}
          <span suppressHydrationWarning className="text-ivory">
            {countdownText(left)}
          </span>
        </span>
      )}
    </button>
  );
}

interface SyncHintProps {
  id: string;
  waitUntil: string | null;
}

/** Ayuda bajo el botón. Siempre ocupa el mismo lugar: cuando termina la espera, nada se corre. */
export function SyncHint({ id, waitUntil }: SyncHintProps) {
  const left = useWaitSeconds(waitUntil);
  return (
    <p id={id} className="flex items-start gap-2 text-sm leading-normal text-mute">
      <ClockIcon className="mt-0.5 size-4" />
      <span>
        {left > 0 ? (
          <>
            Enka pide esperar entre consultas: podés volver a sincronizar en{" "}
            <b suppressHydrationWarning className="font-mono font-medium text-soft">
              {countdownText(left)}
            </b>
            .
          </>
        ) : (
          "Trae de Enka los personajes que mostrás en el juego. Si recién cambiaste tu vitrina, esperá unos 3 minutos: Enka tarda en enterarse."
        )}
      </span>
    </p>
  );
}

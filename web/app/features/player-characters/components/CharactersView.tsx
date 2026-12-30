"use client";

import Link from "next/link";
import { type ReactNode, type RefObject, useId, useRef, useState } from "react";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { Notice, type NoticeTone } from "../../../core/components/Notice";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import { SECONDARY_BUTTON } from "../../../core/utils/form-ui";
import { ROUTES } from "../../../core/utils/routes";
import { removeCharacterAction, syncCharactersAction } from "../actions/game-account.actions";
import { useRefreshWhileMounted } from "../hooks/useRefreshWhileMounted";
import type { GameAccount, PlayerCharacter } from "../interfaces/player-character.interface";
import { formatWait } from "../utils/game-account.errors";
import {
  characterCounts,
  HIDDEN_SHOWCASE_TEXT,
  isGoneFromShowcase,
  latestInstant,
  outcomeMessage,
  removalKind,
} from "../utils/player-character.utils";
import { CharacterCard } from "./CharacterCard";
import { ConfirmDialog } from "./ConfirmDialog";
import { LinkIcon } from "./GameIcons";
import { EnkaCredit } from "./EnkaCredit";
import { LocalTime } from "./LocalTime";
import { OrbitArt } from "./OrbitArt";
import { SyncButton, SyncHint } from "./SyncButton";

interface CharactersViewProps {
  account: GameAccount | null;
  characters: PlayerCharacter[];
}

interface Message {
  tone: NoticeTone;
  text: string;
  codigo?: string;
  retryAfter?: number;
}

const FALLBACK_RETRY_SECONDS = 60;

/** Lo que hay que decir antes de quitar un personaje (R23). */
function RemovalText({ kind, name }: { kind: "manual" | "gone" | "returns"; name: string }) {
  if (kind === "manual") {
    return <p>Se borra tu copia guardada de {name}. La cargaste a mano: no vuelve con la sincronización.</p>;
  }
  if (kind === "gone") {
    return <p>Se borra tu copia guardada de {name}. Ya no aparece en tu vitrina del juego, así que no vuelve.</p>;
  }
  return (
    <p>
      Se borra tu copia guardada. Como todavía se muestra en la vitrina de tu juego,{" "}
      <b className="font-semibold text-ivory">vuelve en la próxima sincronización</b>. Si no querés que vuelva, quitalo
      de la vitrina del juego.
    </p>
  );
}

/** `/mis-personajes` (R20-R23, R26): los personajes guardados, con sincronización y baja. */
export function CharactersView({ account, characters }: CharactersViewProps) {
  const [acct, setAcct] = useState(account);
  const [lastAccount, setLastAccount] = useState(account);
  const [removed, setRemoved] = useState<ReadonlySet<number>>(new Set());
  const [lastCharacters, setLastCharacters] = useState(characters);
  // La página se actualizó con datos nuevos del servidor: lo local ya no hace falta.
  if (account !== lastAccount) {
    setLastAccount(account);
    setAcct(account);
  }
  if (characters !== lastCharacters) {
    setLastCharacters(characters);
    setRemoved(new Set());
  }

  const [busy, setBusy] = useState<"sync" | "remove" | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [retryAt, setRetryAt] = useState<string | null>(null);
  const [target, setTarget] = useState<PlayerCharacter | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hintId = useId();
  const { refresh, refreshing } = useRefreshWhileMounted();

  const visible = characters.filter((c) => !removed.has(c.id));
  const syncedAt = acct?.syncedAt ?? null;
  const waitUntil = latestInstant(acct?.nextSyncAt ?? null, retryAt);

  async function sync() {
    setBusy("sync");
    setMessage(null);
    const result = await syncCharactersAction("mis-personajes");
    setBusy(null);
    if (!result.ok) {
      const retry = result.retryAfter ?? (result.codigo === "enka_no_disponible" ? FALLBACK_RETRY_SECONDS : undefined);
      setMessage({ tone: "error", text: result.error, codigo: result.codigo, retryAfter: retry });
      if (retry) setRetryAt(new Date(Date.now() + retry * 1000).toISOString());
      if (result.codigo === "respuesta_ilegible") refresh();
      return;
    }
    setAcct((current) =>
      current
        ? { ...current, syncedAt: result.data.syncedAt ?? current.syncedAt, nextSyncAt: result.data.nextSyncAt }
        : current,
    );
    setMessage(outcomeMessage("sync", result.data));
    setRetryAt(null);
    refresh();
  }

  async function remove() {
    if (!target) return;
    setBusy("remove");
    setRemoveError(null);
    const result = await removeCharacterAction(target.id);
    setBusy(null);
    if (!result.ok) return setRemoveError(result.error);
    const removedName = target.name ?? `el personaje ${target.id}`;
    const kind = removalKind(target, syncedAt);
    setRemoved((current) => new Set(current).add(target.id));
    setTarget(null);
    setMessage({
      tone: "ok",
      text:
        kind === "returns"
          ? `Quitamos a ${removedName}. Si todavía está en tu vitrina del juego, vuelve en la próxima sincronización.`
          : `Quitamos a ${removedName}.`,
    });
    // La tarjeta con el foco se fue: el foco pasa al título de la lista, ya con la lista nueva.
    window.setTimeout(() => headingRef.current?.focus(), 0);
    refresh();
  }

  const syncBlock = acct && (
    <section aria-label="Sincronización" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-sm text-soft">UID {acct.uid}</span>
        <span className="text-sm text-mute">
          {syncedAt ? (
            <>
              {message?.codigo === "enka_no_disponible" ? "Última copia: " : "Sincronizado "}
              <LocalTime iso={syncedAt} withTime />
            </>
          ) : (
            "Todavía sin sincronizar"
          )}
        </span>
      </div>
      <SyncButton waitUntil={waitUntil} pending={busy === "sync"} onSync={sync} hintId={hintId} />
      <SyncHint id={hintId} waitUntil={waitUntil} />
      {message && <MessageNotice message={message} syncedAt={syncedAt} />}
    </section>
  );

  let body: ReactNode;
  if (!acct && visible.length === 0) {
    body = (
      <>
        {message && <MessageNotice message={message} syncedAt={null} />}
        <EmptyState
          headingRef={headingRef}
          title="Todavía no tenés personajes"
          text="Vinculá tu UID en tu cuenta y sincronizá: traemos los personajes que mostrás en el juego."
        />
        <Link href={ROUTES.cuentaJuego} className={`${SECONDARY_BUTTON} sm:w-auto sm:self-center`}>
          <LinkIcon />
          Vincular mi UID
        </Link>
      </>
    );
  } else if (visible.length === 0) {
    body = (
      <>
        {syncBlock}
        {!message && <Notice tone="info">{HIDDEN_SHOWCASE_TEXT}</Notice>}
        <EmptyState headingRef={headingRef} title="Sin personajes por ahora" text="Cuando muestres personajes en el juego, sincronizá y los traemos acá." small />
        <EnkaCredit />
      </>
    );
  } else {
    body = (
      <>
        {syncBlock}
        {!acct && (
          <p className="text-sm leading-normal text-mute">
            Estos personajes no vienen de un UID vinculado.{" "}
            <Link href={ROUTES.cuentaJuego} className="font-semibold text-brass underline underline-offset-3">
              Vinculá el tuyo
            </Link>{" "}
            para traer los del juego.
          </p>
        )}
        {!acct && message && <MessageNotice message={message} syncedAt={null} />}
        <h2 ref={headingRef} tabIndex={-1} className="-mb-2 font-display text-lg font-semibold outline-none">
          Guardados
        </h2>
        <ul className="flex flex-col gap-3.5">
          {visible.map((character) => (
            <CharacterCard
              key={character.id}
              character={character}
              gone={isGoneFromShowcase(character, syncedAt)}
              onRemove={(item, button) => {
                opener.current = button;
                setRemoveError(null);
                setTarget(item);
              }}
            />
          ))}
        </ul>
        <EnkaCredit />
      </>
    );
  }

  const targetName = target ? (target.name ?? `el personaje ${target.id}`) : "";

  return (
    <div className="relative isolate flex flex-1 flex-col overflow-clip">
      <SkyOrbits />
      <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 pt-8 pb-16 sm:pt-12">
        <header className={PAGE_HEADER_CLASS}>
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(1.8rem,6vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em]">
              Mis personajes
            </h1>
            <p className="mt-2 text-[15px] text-mute">
              {characters.length === 0 && visible.length === 0 ? "Tus personajes del juego, guardados en AstralMeta." : characterCounts(visible)}
            </p>
          </div>
        </header>
        <div className="mt-6 flex flex-col gap-5">{body}</div>
      </main>
      <ConfirmDialog
        open={target !== null}
        title={`¿Quitar a ${targetName} de Mis personajes?`}
        confirmLabel="Quitar personaje"
        pendingLabel="Quitando…"
        icon="trash"
        pending={busy === "remove" || refreshing}
        error={removeError}
        onConfirm={remove}
        onCancel={() => setTarget(null)}
        restoreFocusRef={opener}
      >
        {target && <RemovalText kind={removalKind(target, syncedAt)} name={targetName} />}
      </ConfirmDialog>
    </div>
  );
}

function MessageNotice({ message, syncedAt }: { message: Message; syncedAt: string | null }) {
  if (message.codigo !== "enka_no_disponible") return <Notice tone={message.tone}>{message.text}</Notice>;
  // La espera va fija en el texto: una cuenta que cambia cada segundo dentro de un aviso se leería sin parar.
  return (
    <Notice tone="error">
      <b className="font-semibold">Enka no respondió.</b> No cambiamos nada: abajo ves tu última copia
      {syncedAt && (
        <>
          {" "}
          (<LocalTime iso={syncedAt} withTime />)
        </>
      )}
      . Probá de nuevo {formatWait(message.retryAfter ?? null)}.
    </Notice>
  );
}

function EmptyState({
  title,
  text,
  headingRef,
  small = false,
}: {
  title: string;
  text: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  small?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-3.5 px-2 pt-4 text-center">
      <OrbitArt className={small ? "size-24" : "size-34"} />
      <h2 ref={headingRef} tabIndex={-1} className="font-display text-xl font-semibold outline-none">
        {title}
      </h2>
      <p className="max-w-80 text-[15px] leading-normal text-soft">{text}</p>
    </div>
  );
}

"use client";

import Link from "next/link";
import { type FormEvent, type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import { FieldMessage, Notice, type NoticeTone } from "../../../core/components/Notice";
import { OkIcon, Spinner } from "../../../core/components/StatusIcons";
import {
  DANGER_BUTTON,
  HINT_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  LINK_CLASS,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "../../../core/utils/form-ui";
import { HEADING_RULE } from "../../../core/utils/ui";
import { ROUTES } from "../../../core/utils/routes";
import {
  linkUidAction,
  syncCharactersAction,
  unlinkAction,
  verifyLinkAction,
} from "../actions/game-account.actions";
import { useRefreshWhileMounted } from "../hooks/useRefreshWhileMounted";
import type { GameAccount, GameAccountState, PendingLink } from "../interfaces/player-character.interface";
import { countdownText, latestInstant, outcomeMessage, sanitizeUid, uidProblem } from "../utils/player-character.utils";
import { ChamferFrame } from "./ChamferFrame";
import { ConfirmDialog } from "./ConfirmDialog";
import { EnkaCredit } from "./EnkaCredit";
import { CopyIcon, UnlinkIcon } from "./GameIcons";
import { LocalTime } from "./LocalTime";
import { SyncButton, SyncHint, useWaitSeconds } from "./SyncButton";

const HEADING = `${HEADING_RULE} pb-4 font-display text-xl font-semibold outline-none`;
const RETRY_FALLBACK_SECONDS = 60;

interface Message {
  tone: NoticeTone;
  text: string;
  /** Va arriba, bajo el título (el resultado de verificar, en una pantalla nueva). Los demás van abajo, para no correr los botones. */
  top?: boolean;
}

export interface SavedCounts {
  enka: number;
  manual: number;
}

interface GameTabProps {
  /** null si la API no respondió: la pestaña lo dice y deja reintentar. */
  state: GameAccountState | null;
  /** Personajes guardados, para decir qué se borra al desvincular; null si no se pudieron leer. */
  saved: SavedCounts | null;
}

const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();

/** Pestaña "Juego" de /cuenta (R1-R9, R20, R24, R26): vincular el UID, verificar, sincronizar y desvincular. */
export function GameTab({ state, saved }: GameTabProps) {
  const [view, setView] = useState<GameAccountState | null>(state);
  const [lastState, setLastState] = useState(state);
  // La página se actualizó con datos nuevos del servidor.
  if (state !== lastState) {
    setLastState(state);
    setView(state);
  }

  const [uid, setUid] = useState("");
  const [editingUid, setEditingUid] = useState(false);
  const [busy, setBusy] = useState<"link" | "verify" | "sync" | "unlink" | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [retryAt, setRetryAt] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [unlinkError, setUnlinkError] = useState<string | null>(null);
  const { refresh, refreshing } = useRefreshWhileMounted();
  const syncHintId = useId();

  const kind = view === null ? "unavailable" : view.account ? "linked" : view.pending && !editingUid ? "code" : "form";
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousKind = useRef(kind);
  useEffect(() => {
    // Al cambiar de paso, el foco va al título: quien navega con teclado o lector se entera.
    if (previousKind.current !== kind) headingRef.current?.focus();
    previousKind.current = kind;
  }, [kind]);

  const fail = (error: string, retryAfter?: number) => {
    setMessage({ tone: "error", text: error });
    if (retryAfter) setRetryAt(inSeconds(retryAfter));
  };

  async function requestCode(value: string) {
    setBusy("link");
    setMessage(null);
    const result = await linkUidAction(value);
    setBusy(null);
    if (!result.ok) return fail(result.error, result.retryAfter);
    setView({ account: null, pending: result.data });
    setEditingUid(false);
    setRetryAt(null);
    refresh();
  }

  async function verify() {
    setBusy("verify");
    setMessage(null);
    const result = await verifyLinkAction();
    setBusy(null);
    if (!result.ok) {
      fail(result.error, result.retryAfter);
      // Sin código vigente o ya vinculada: el estado real es otro; se vuelve a pedir.
      if (result.codigo === "sin_codigo") setView({ account: null, pending: null });
      if (result.codigo === "cuenta_ya_vinculada" || result.codigo === "respuesta_ilegible") refresh();
      return;
    }
    setView({ account: result.data.account, pending: null });
    setMessage({ ...outcomeMessage("verify", result.data), top: true });
    setRetryAt(null);
    refresh();
  }

  async function sync() {
    setBusy("sync");
    setMessage(null);
    const result = await syncCharactersAction("cuenta");
    setBusy(null);
    if (!result.ok) {
      fail(result.error, result.retryAfter ?? (result.codigo === "enka_no_disponible" ? RETRY_FALLBACK_SECONDS : undefined));
      if (result.codigo === "respuesta_ilegible") refresh();
      return;
    }
    const { syncedAt, nextSyncAt } = result.data;
    setView((current) =>
      current?.account
        ? { ...current, account: { ...current.account, syncedAt: syncedAt ?? current.account.syncedAt, nextSyncAt } }
        : current,
    );
    setMessage(outcomeMessage("sync", result.data));
    setRetryAt(null);
    refresh();
  }

  async function unlink() {
    setBusy("unlink");
    setUnlinkError(null);
    const result = await unlinkAction();
    setBusy(null);
    if (!result.ok) return setUnlinkError(result.error);
    setConfirming(false);
    setView({ account: null, pending: null });
    setUid("");
    setMessage(null);
    refresh();
  }

  if (kind === "unavailable") {
    return (
      <div className="flex flex-col gap-5">
        <h2 ref={headingRef} tabIndex={-1} className={HEADING}>
          Tu cuenta del juego
        </h2>
        <Notice tone="error">No pudimos leer el estado de tu UID. Tu vínculo no cambió: probá de nuevo en unos minutos.</Notice>
        <button type="button" onClick={refresh} aria-busy={refreshing} className={`${SECONDARY_BUTTON} sm:w-auto sm:self-start`}>
          {refreshing && <Spinner />}
          Reintentar
        </button>
      </div>
    );
  }

  if (view?.account) {
    const account = view.account;
    const waitUntil = latestInstant(account.nextSyncAt, retryAt);
    return (
      <div className="flex flex-col gap-5">
        <h2 ref={headingRef} tabIndex={-1} className={HEADING}>
          UID vinculado
        </h2>
        {message?.top && <Notice tone={message.tone}>{message.text}</Notice>}
        <AccountSummary account={account} />
        <Link href={ROUTES.misPersonajes} className={PRIMARY_BUTTON}>
          Ver mis personajes
        </Link>
        <div className="flex flex-col gap-3">
          <SyncButton waitUntil={waitUntil} pending={busy === "sync"} onSync={sync} hintId={syncHintId} />
          <SyncHint id={syncHintId} waitUntil={waitUntil} />
          {/* Debajo del botón: un aviso arriba lo correría justo después de tocarlo (L11). */}
          {message && !message.top && <Notice tone={message.tone}>{message.text}</Notice>}
        </div>
        <div className="mt-2 flex flex-col gap-3 border-t border-line pt-5">
          <p className={HINT_CLASS}>
            Para usar otro UID, primero desvinculá este: se borran los personajes que vinieron de Enka.
          </p>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setUnlinkError(null);
              setConfirming(true);
            }}
            className={DANGER_BUTTON}
          >
            <UnlinkIcon />
            Desvincular UID
          </button>
        </div>
        <EnkaCredit />
        <ConfirmDialog
          open={confirming}
          title={`¿Desvincular el UID ${account.uid}?`}
          confirmLabel="Desvincular y borrar"
          pendingLabel="Desvinculando…"
          icon="unlink"
          pending={busy === "unlink"}
          error={unlinkError}
          onConfirm={unlink}
          onCancel={() => setConfirming(false)}
        >
          <UnlinkWarning saved={saved} />
        </ConfirmDialog>
      </div>
    );
  }

  if (kind === "code" && view?.pending) {
    return (
      <CodePanel
        pending={view.pending}
        busy={busy}
        message={message}
        retryAt={retryAt}
        headingRef={headingRef}
        onVerify={verify}
        onNewCode={() => requestCode(view.pending!.uid)}
        onChangeUid={() => {
          setUid(view.pending!.uid);
          setEditingUid(true);
          setMessage(null);
        }}
      />
    );
  }

  return (
    <UidForm
      uid={uid}
      onUid={(value) => {
        setUid(value);
        setMessage(null);
      }}
      busy={busy === "link"}
      message={message}
      headingRef={headingRef}
      onSubmit={() => requestCode(uid)}
      onCancel={editingUid ? () => setEditingUid(false) : null}
    />
  );
}

function UnlinkWarning({ saved }: { saved: SavedCounts | null }) {
  if (!saved) {
    return (
      <p>
        Se borran el UID y los personajes que vinieron de Enka. Los que cargaste a mano se conservan.
      </p>
    );
  }
  return (
    <p>
      Se borran el UID y {saved.enka === 1 ? "el " : "los "}
      <b className="font-semibold text-ivory">
        {saved.enka} {saved.enka === 1 ? "personaje que vino" : "personajes que vinieron"} de Enka
      </b>
      .{" "}
      {saved.manual === 0 ? (
        "No tenés personajes cargados a mano."
      ) : (
        <>
          {saved.manual === 1 ? "El " : "Los "}
          <b className="font-semibold text-ivory">
            {saved.manual} que cargaste a mano
          </b>{" "}
          se {saved.manual === 1 ? "conserva" : "conservan"}.
        </>
      )}
    </p>
  );
}

function AccountSummary({ account }: { account: GameAccount }) {
  const rows: [string, ReactNode][] = [
    ["UID", <span key="u" className="font-mono">{account.uid}</span>],
    ["Apodo", account.nickname || "Sin apodo"],
    ["Nivel de Trazacaminos", <span key="n" className="font-mono">{account.level}</span>],
    [
      "Última sincronización",
      account.syncedAt ? <LocalTime key="s" iso={account.syncedAt} withTime /> : "Todavía no sincronizaste",
    ],
  ];
  return (
    <ChamferFrame cut={14}>
      <dl className="flex flex-col px-4 py-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-b border-line py-2.5 text-[15px] last:border-b-0">
            <dt className="text-sm text-mute">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </ChamferFrame>
  );
}

interface UidFormProps {
  uid: string;
  onUid: (value: string) => void;
  busy: boolean;
  message: Message | null;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onSubmit: () => void;
  onCancel: (() => void) | null;
}

function UidForm({ uid, onUid, busy, message, headingRef, onSubmit, onCancel }: UidFormProps) {
  const id = useId();
  const problem = uidProblem(uid);
  const valid = uid.length === 9 && problem === null;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (valid && !busy) onSubmit();
  }

  return (
    <form method="post" onSubmit={submit} noValidate className="flex flex-col gap-5">
      <h2 ref={headingRef} tabIndex={-1} className={HEADING}>
        Vinculá tu cuenta del juego
      </h2>
      <p className="text-[15px] leading-relaxed text-soft">
        Traemos tus personajes desde Enka.Network. Nunca te pedimos usuario ni contraseña del juego: solo leemos lo que
        ya mostrás.
      </p>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-uid`} className={LABEL_CLASS}>
          UID del juego
        </label>
        <input
          id={`${id}-uid`}
          name="uid"
          inputMode="numeric"
          autoComplete="off"
          maxLength={9}
          value={uid}
          onChange={(event) => onUid(sanitizeUid(event.target.value))}
          aria-invalid={problem ? true : undefined}
          aria-describedby={`${id}-msg ${id}-hint`}
          className={`${INPUT_CLASS} font-mono text-[17px] tracking-[0.1em]`}
        />
        <div id={`${id}-msg`} className="min-h-5">
          {uid !== "" &&
            (problem ? (
              <FieldMessage tone="error">{problem}</FieldMessage>
            ) : valid ? (
              <FieldMessage tone="ok">9 dígitos. Listo para pedir el código.</FieldMessage>
            ) : null)}
        </div>
        <p id={`${id}-hint`} className={HINT_CLASS}>
          Lo ves abajo a la derecha en la pantalla del juego. Un UID por cuenta: si querés otro, primero desvinculás este.
        </p>
      </div>
      <button type="submit" disabled={!valid || busy} aria-busy={busy} className={PRIMARY_BUTTON}>
        {busy && <Spinner />}
        {busy ? "Pidiendo el código…" : "Obtener código"}
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} className={SECONDARY_BUTTON}>
          Volver al código
        </button>
      )}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
    </form>
  );
}

const STEPS: ReactNode[] = [
  <>
    <b className="font-semibold text-ivory">En el juego</b> abrí el menú y entrá a tu Perfil.
  </>,
  <>
    Tocá el lápiz de la <b className="font-semibold text-ivory">firma</b>.
  </>,
  <>
    <b className="font-semibold text-ivory">Pegá el código</b>. Podés dejar el texto que ya tenías.
  </>,
  <>
    Guardá la firma y volvé acá a tocar <b className="font-semibold text-ivory">Verificar</b>.
  </>,
];

interface CodePanelProps {
  pending: PendingLink;
  busy: "link" | "verify" | "sync" | "unlink" | null;
  message: Message | null;
  retryAt: string | null;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onVerify: () => void;
  onNewCode: () => void;
  onChangeUid: () => void;
}

function CodePanel({ pending, busy, message, retryAt, headingRef, onVerify, onNewCode, onChangeUid }: CodePanelProps) {
  const hintId = useId();
  const [copied, setCopied] = useState<"ok" | "fail" | null>(null);

  useEffect(() => {
    if (copied !== "ok") return;
    const timer = window.setTimeout(() => setCopied(null), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(pending.code);
      setCopied("ok");
    } catch {
      setCopied("fail");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <h2 ref={headingRef} tabIndex={-1} className={HEADING}>
        Ponelo en tu firma
      </h2>
      <ChamferFrame cut={14}>
        <div className="flex flex-col gap-3 p-4">
          <span className="text-sm font-semibold text-soft">Tu código</span>
          <p className="border border-line bg-void py-2.5 text-center font-mono text-[28px] leading-none font-semibold tracking-[0.14em] text-brass select-all">
            {pending.code}
          </p>
          <button type="button" onClick={copy} className={SECONDARY_BUTTON}>
            <CopyIcon />
            {copied === "ok" ? "Copiado" : "Copiar código"}
          </button>
          <span role="status" className="sr-only">
            {copied === "ok" ? "Código copiado" : copied === "fail" ? "No se pudo copiar" : ""}
          </span>
          {copied === "fail" && <FieldMessage tone="error">No pudimos copiarlo. Tocá el código para seleccionarlo y copialo.</FieldMessage>}
          <p className={HINT_CLASS}>
            Vale hasta el <LocalTime iso={pending.expiresAt} withTime />, solo para el UID{" "}
            <span className="font-mono">{pending.uid}</span>. Si pedís otro, este deja de valer.
          </p>
        </div>
      </ChamferFrame>

      <div className="flex flex-col gap-3">
        <h3 className="font-body text-lg font-semibold">Cómo ponerlo en tu firma</h3>
        <ol className="flex flex-col gap-3">
          {STEPS.map((step, index) => (
            <li key={index} className="relative min-h-7 pl-10 text-[15px] leading-normal text-soft">
              <span
                aria-hidden="true"
                className="absolute top-0 left-0 grid size-7 place-items-center border border-brass font-mono text-sm font-semibold text-brass"
              >
                {index + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
        <p className={HINT_CLASS}>Después de verificar podés volver a tu firma anterior: no se comprueba otra vez.</p>
      </div>

      <div className="flex flex-col gap-3">
        <VerifyButton busy={busy === "verify"} retryAt={retryAt} hintId={hintId} onVerify={onVerify} />
        <p id={hintId} className={`${HINT_CLASS} text-center`}>
          {busy === "verify"
            ? "Leyendo tu firma en Enka. Suele tardar unos segundos."
            : "Se puede reintentar cada minuto."}
        </p>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <button type="button" onClick={onNewCode} disabled={busy !== null} aria-busy={busy === "link"} className={SECONDARY_BUTTON}>
          {busy === "link" && <Spinner />}
          Pedir otro código
        </button>
        <button type="button" onClick={onChangeUid} disabled={busy !== null} className={`${LINK_CLASS} min-h-12 self-center text-sm`}>
          Cambiar el UID {pending.uid}
        </button>
      </div>
    </div>
  );
}

function VerifyButton({ busy, retryAt, hintId, onVerify }: { busy: boolean; retryAt: string | null; hintId: string; onVerify: () => void }) {
  const left = useWaitSeconds(retryAt);
  const blocked = busy || left > 0;
  return (
    <button
      type="button"
      aria-disabled={blocked}
      aria-busy={busy}
      aria-describedby={hintId}
      onClick={() => {
        if (!blocked) onVerify();
      }}
      className={`${PRIMARY_BUTTON} aria-disabled:cursor-not-allowed aria-disabled:border-line-strong aria-disabled:bg-hull-2 aria-disabled:text-soft aria-disabled:hover:bg-hull-2`}
    >
      {busy ? <Spinner /> : left > 0 ? null : <OkIcon />}
      {busy ? "Verificando…" : left > 0 ? "Verificar de nuevo" : "Verificar"}
      {!busy && left > 0 && (
        <span className="ml-1 border-l border-line-strong pl-2.5 font-mono text-[13px] font-medium">
          en{" "}
          <span suppressHydrationWarning>{countdownText(left)}</span>
        </span>
      )}
    </button>
  );
}

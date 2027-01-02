"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { publishContentAction } from "../actions/publish.actions";
import type { ConfirmCopy } from "../../../core/components/ConfirmDialog";
import type { ClearDraftButtonProps } from "../components/ClearDraftButton";
import type { PublishBarProps } from "../components/PublishBar";
import { useLeaveGuard, useUnsavedChanges } from "../../../core/components/UnsavedChanges";
import type { PublishRequest, PublishResult } from "../interfaces/publish.interface";
import { MAX_SENT_VERSIONS } from "../utils/publish-request";
import {
  clearStep,
  hasChanges,
  normalizePatch,
  planPublish,
  publishNotice,
  publishState,
  settleDraft,
  type PublishNotice,
} from "../utils/publish.utils";

const DISCARD_COPY: ConfirmCopy = {
  title: "¿Descartar los cambios?",
  description: "Vuelves a lo último que publicaste.",
  confirmLabel: "Descartar cambios",
  cancelLabel: "Seguir editando",
};

const RELOAD_COPY: ConfirmCopy = {
  title: "¿Cargar la versión nueva?",
  description:
    "Se pierden tus cambios sin publicar y ves la versión que se guardó después de abrir el editor.",
  confirmLabel: "Cargar la versión nueva",
  cancelLabel: "Seguir editando",
};

const CLEAR_COPY: ConfirmCopy = {
  title: "¿Vaciar el editor?",
  description: "Se pierden los cambios que no publicaste. Lo publicado sigue en la web hasta que publiques.",
  confirmLabel: "Vaciar",
  cancelLabel: "Seguir editando",
};

const CLEARED: PublishNotice = {
  tone: "ok",
  text: "Vaciado. Publica para borrarlo de la web, o descarta para recuperar lo publicado.",
};

interface PublishDraftOptions<D extends { patch: string }> {
  /** Solo se lee al montar: un refresco posterior no pisa el borrador. */
  initial: D;
  version: string;
  isEmpty: (draft: D) => boolean;
  /** El borrador sin contenido, para el botón de vaciar. */
  empty: (draft: D) => D;
  toRequest: (draft: D, version: string) => PublishRequest;
  /** Limpia lo que no cuenta como cambio (p. ej. espacios); se aplica al comparar y al publicar. */
  normalize?: (draft: D) => D;
  /** Error propio del editor antes de publicar, o null. */
  validate?: (draft: D) => string | null;
  clearConfirm: { title: string; confirmLabel: string };
  /** Se llama cuando el borrador se vació, no si se cancela la confirmación. */
  onCleared?: () => void;
  /** Se llama cuando se descartan los cambios (por el botón o al salir), para soltar lo que dependía de ellos. */
  onDiscarded?: () => void;
  /** Se llama al empezar a enviar, con el borrador ya fijado: lo que se edite desde ahora es posterior al envío. */
  onSending?: () => void;
  /** Se llama cuando el servidor confirmó la publicación. */
  onPublished?: () => void;
}

export function usePublishDraft<D extends { patch: string }>({
  initial,
  version,
  isEmpty,
  empty,
  toRequest,
  normalize,
  validate,
  clearConfirm,
  onCleared,
  onDiscarded,
  onSending,
  onPublished,
}: PublishDraftOptions<D>) {
  const clean = (value: D): D => {
    const normalized = normalize ? normalize(value) : value;
    return { ...normalized, patch: normalizePatch(normalized.patch) };
  };

  const [draft, setDraft] = useState(initial);
  const [published, setPublished] = useState(() => ({ value: clean(initial), version }));
  const [notice, setNotice] = useState<PublishNotice | null>(null);
  const [patchInvalid, setPatchInvalid] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [confirm, setConfirm] = useState<PublishBarProps["confirm"]>(null);

  const inFlight = useRef(false);
  /** Lo enviado sin respuesta: si resulta que se guardó, no es un conflicto con otra persona. */
  const sentVersions = useRef<string[]>([]);
  const focusPublish = useRef(false);
  const patchRef = useRef<HTMLInputElement>(null);
  const publishRef = useRef<HTMLButtonElement>(null);
  const { allowUnload } = useLeaveGuard();

  const cleaned = clean(draft);
  const dirty = hasChanges({
    draft: cleaned,
    published: published.value,
    draftEmpty: isEmpty(cleaned),
    publishedEmpty: isEmpty(published.value),
  });

  const clearNotice = () => {
    setNotice(null);
    setPatchInvalid(false);
  };

  const showError = (text: string) => {
    setNotice({ tone: "error", text });
    setPatchInvalid(false);
  };

  const update = (next: D | ((current: D) => D)) => {
    setDraft(next);
    clearNotice();
  };

  const discard = useCallback(() => {
    setDraft(published.value);
    setNotice(null);
    setPatchInvalid(false);
    setConfirm(null);
    onDiscarded?.();
  }, [published, onDiscarded]);

  useUnsavedChanges(dirty, discard, publishing);

  // Descartar y vaciar quitan su propio botón: el foco pasa a Publicar después del render, cuando
  // el diálogo ya se cerró y la fila de publicar ya se ve en pantallas angostas.
  useEffect(() => {
    if (confirm || !focusPublish.current) return;
    focusPublish.current = false;
    publishRef.current?.focus();
  }, [confirm, draft]);

  const send = async (sent: D) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPublishing(true);
    clearNotice();
    onSending?.();

    let result: PublishResult;
    try {
      result = await publishContentAction({
        ...toRequest(sent, published.version),
        sentVersions: sentVersions.current,
      });
    } catch {
      result = { status: "uncertain" };
    }

    inFlight.current = false;
    setPublishing(false);
    if (result.status === "uncertain" && result.version) {
      sentVersions.current = [...sentVersions.current, result.version].slice(-MAX_SENT_VERSIONS);
    }
    if (result.status === "published") {
      sentVersions.current = [];
      setPublished({ value: sent, version: result.version });
      setDraft((current) => settleDraft(current, sent, clean));
      onPublished?.();
    }
    setNotice(publishNotice(result, isEmpty(sent)));
  };

  const publish = () => {
    if (inFlight.current) return;
    const next = clean(draft);
    const plan = planPublish({
      dirty,
      validationError: dirty ? (validate?.(next) ?? null) : null,
      patch: next.patch,
      isEmpty: isEmpty(next),
      publishedEmpty: isEmpty(published.value),
    });

    if (plan.step === "error") {
      showError(plan.text);
      if (plan.field === "patch") {
        setPatchInvalid(true);
        patchRef.current?.focus();
      }
    } else if (plan.step === "confirm-clear") {
      setConfirm({
        ...clearConfirm,
        description: "Dejará de verse en la web. No se puede deshacer.",
        cancelLabel: "Seguir editando",
        onConfirm: () => void send(next),
      });
    } else if (plan.step === "send") {
      void send(next);
    }
  };

  const requestDiscard = () => {
    // Descartar a mitad de un envío dejaría en pantalla algo distinto de lo que se publica.
    if (inFlight.current) return;
    setConfirm({
      ...DISCARD_COPY,
      onConfirm: () => {
        discard();
        focusPublish.current = true;
      },
    });
  };

  const step = clearStep({
    dirty,
    isEmpty: isEmpty(cleaned),
    publishedEmpty: isEmpty(published.value),
  });

  const requestClear = () => {
    if (inFlight.current) return;
    const run = () => {
      update(empty);
      setNotice(CLEARED);
      onCleared?.();
      focusPublish.current = true;
    };
    if (step === "confirm") setConfirm({ ...CLEAR_COPY, onConfirm: run });
    else run();
  };

  const reload = () => {
    const run = () => {
      allowUnload();
      window.location.reload();
    };
    if (dirty) setConfirm({ ...RELOAD_COPY, onConfirm: run });
    else run();
  };

  const bar: PublishBarProps = {
    patch: draft.patch,
    patchInvalid,
    patchRef,
    publishRef,
    status: publishState({ dirty, isEmpty: isEmpty(published.value) }),
    dirty,
    publishing,
    notice,
    confirm,
    onPatchChange: (patch) => update((current) => ({ ...current, patch })),
    onPublish: publish,
    onDiscard: requestDiscard,
    onReload: reload,
    onCloseConfirm: () => setConfirm(null),
  };

  const clear: ClearDraftButtonProps = {
    available: step !== "none",
    publishing,
    onClear: requestClear,
  };

  return { draft, update, dirty, publishing, showError, clearNotice, bar, clear };
}

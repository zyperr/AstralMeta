"use client";

import { type Ref, type RefObject, useEffect, useId, useRef, useState } from "react";
import { ModalDialog } from "../../../core/components/ModalDialog";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../../../core/utils/form-ui";
import type { RelicSlot } from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { CharacterDraft, RelicCatalog } from "../interfaces/character-editor.interface";
import type { PlayerRelic } from "../interfaces/player-character.interface";
import { copyRelicSet, type RelicSetCopyPlan, toDraftRelic } from "../utils/character-draft";
import { copyFocusTarget } from "../utils/copy-ui";
import { pieceOf } from "../utils/relic-rules";
import { EDITOR_SLOT_TITLE } from "../utils/slots";
import { CatalogImage } from "./CatalogImage";
import { CloseIcon } from "./GameIcons";
import { Hint, NO_DATA, Note, ROW_BUTTON } from "./EditorPanels";

/** Otro personaje guardado con reliquias, del que se puede copiar el set completo (S5). */
export interface SetSource {
  characterId: number;
  name: string;
  icon: string | null;
  relics: PlayerRelic[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const listOf = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`);
const slotNames = (slots: readonly RelicSlot[]) => slots.map((slot) => EDITOR_SLOT_TITLE[slot]);

/** El texto de lo que se copió, para el aviso que queda en el editor. */
export function copyNotice(name: string, plan: RelicSetCopyPlan): string {
  const parts = [`Copiaste ${plural(plan.copied.length, "pieza", "piezas")} de ${name}: ${listOf(slotNames(plan.copied))}.`];
  if (plan.kept.length > 0) parts.push(`Quedaron como estaban: ${listOf(slotNames(plan.kept))}.`);
  if (plan.unusable.length > 0) parts.push(`No se copió ${listOf(slotNames(plan.unusable))}: esa pieza todavía no está en el catálogo.`);
  parts.push("Son copias: si las cambiás, las de " + name + " no cambian. Nada se guarda hasta que toques Guardar.");
  return parts.join(" ");
}

interface CopySetConfirmProps {
  name: string;
  plan: RelicSetCopyPlan;
  draft: CharacterDraft;
  catalog: RelicCatalog;
  onConfirm: () => void;
  onBack: () => void;
  /** Para llevar el foco al encabezado al aparecer la confirmación (lo anuncia el lector de pantalla). */
  headingRef?: Ref<HTMLHeadingElement>;
}

/** Antes de pisar piezas ya puestas: dice cuáles se reemplazan, cuáles se agregan y cuáles quedan. */
export function CopySetConfirm({ name, plan, draft, catalog, onConfirm, onBack, headingRef }: CopySetConfirmProps) {
  const current = (slot: RelicSlot) => {
    const relic = draft.relics.find((r) => r.slot === slot);
    return (relic && pieceOf(catalog, relic.id)?.name) ?? NO_DATA;
  };
  return (
    <div className="flex flex-col gap-4">
      <h3 ref={headingRef} tabIndex={-1} className="font-body text-lg font-semibold outline-none">
        Confirmá la copia del set de {name}
      </h3>
      <p className="text-[15px] leading-normal text-soft">
        Vas a copiar el set de <b className="font-semibold text-ivory">{name}</b>.
      </p>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-ivory">Se van a reemplazar estas piezas que ya tenías puestas:</p>
        <ul className="flex flex-col gap-1 border-l-2 border-brass bg-hull px-3 py-2 text-sm text-soft">
          {plan.replaced.map((slot) => (
            <li key={slot}>
              {EDITOR_SLOT_TITLE[slot]}: {current(slot)}
            </li>
          ))}
        </ul>
      </div>
      {plan.added.length > 0 && <p className="text-sm text-soft">Se agregan: {listOf(slotNames(plan.added))}.</p>}
      {plan.kept.length > 0 && <p className="text-sm text-soft">Quedan como están: {listOf(slotNames(plan.kept))}.</p>}
      {plan.unusable.length > 0 && (
        <p className="text-sm text-soft">No se copian (esa pieza todavía no está en el catálogo): {listOf(slotNames(plan.unusable))}.</p>
      )}
      <Hint>No se guarda nada hasta que toques Guardar: podés deshacer la copia desde el editor.</Hint>
      <div className="flex flex-col gap-3">
        <button type="button" onClick={onConfirm} className={PRIMARY_BUTTON}>
          Reemplazar y copiar
        </button>
        <button type="button" onClick={onBack} className={SECONDARY_BUTTON}>
          Elegir otro personaje
        </button>
      </div>
    </div>
  );
}

interface CopySetPanelProps {
  sources: SetSource[];
  draft: CharacterDraft;
  catalog: RelicCatalog;
  /** Aplica la copia al borrador (un solo cambio). */
  onApply: (source: SetSource, plan: RelicSetCopyPlan) => void;
  onClose: () => void;
}

/** La lista de personajes y, si la copia pisa piezas, la confirmación: todo dentro del mismo diálogo. */
export function CopySetPanel({ sources, draft, catalog, onApply, onClose }: CopySetPanelProps) {
  const [pending, setPending] = useState<{ source: SetSource; plan: RelicSetCopyPlan } | null>(null);
  const [nothing, setNothing] = useState<string | null>(null);
  // El foco acompaña el cambio de pantalla (JD-A3-003): al encabezado de la confirmación y, al volver, a la fila elegida.
  const chosenId = useRef<number | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const rowRefs = useRef(new Map<number, HTMLButtonElement>());
  const confirming = pending !== null;
  useEffect(() => {
    const target = copyFocusTarget({ confirming, chosenId: chosenId.current });
    if (target?.kind === "heading") headingRef.current?.focus();
    else if (target) rowRefs.current.get(target.characterId)?.focus();
  }, [confirming]);

  const pick = (source: SetSource) => {
    chosenId.current = source.characterId;
    const { plan } = copyRelicSet({ draft, trimmed: [] }, source.relics.map(toDraftRelic), catalog);
    if (plan.copied.length === 0) {
      setNothing(
        plan.unusable.length > 0
          ? `De ${source.name} no se puede copiar nada: sus piezas todavía no están en el catálogo.`
          : `${source.name} tiene las mismas piezas que ya tenés puestas: no hay nada para copiar.`,
      );
      return;
    }
    setNothing(null);
    if (plan.replaced.length > 0) setPending({ source, plan });
    else {
      onApply(source, plan);
      onClose();
    }
  };

  if (pending) {
    return (
      <CopySetConfirm
        name={pending.source.name}
        plan={pending.plan}
        draft={draft}
        catalog={catalog}
        headingRef={headingRef}
        onBack={() => setPending(null)}
        onConfirm={() => {
          onApply(pending.source, pending.plan);
          onClose();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Hint>Se copian todas sus piezas a este borrador. Las ranuras que el otro no tiene quedan como están. No es un inventario: las copias son independientes.</Hint>
      <ul className="flex flex-col gap-2">
        {sources.map((source) => {
          const sets = [...new Set(source.relics.map((r) => r.set?.name).filter((n): n is string => Boolean(n)))];
          return (
            <li key={source.characterId}>
              <button
                type="button"
                ref={(node) => {
                  if (node) rowRefs.current.set(source.characterId, node);
                  else rowRefs.current.delete(source.characterId);
                }}
                onClick={() => pick(source)}
                className={`${ROW_BUTTON} min-h-14`}
              >
                <CatalogImage src={source.icon} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-tight font-semibold break-words">{source.name}</span>
                  <span className="block text-xs text-soft">{plural(source.relics.length, "pieza", "piezas")}</span>
                  <span className="block text-xs break-words text-soft">{sets.length > 0 ? listOf(sets) : NO_DATA}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {/* Lugar reservado: el aviso no mueve la lista (L11). */}
      <div role="status" className="min-h-[4.5rem]">
        {nothing && <Note>{nothing}</Note>}
      </div>
    </div>
  );
}

interface CopySetDialogProps extends CopySetPanelProps {
  open: boolean;
  restoreFocusRef: RefObject<HTMLElement | null>;
}

/**
 * El diálogo de "Copiar el set de otro personaje": hoja abajo en el móvil, centrado desde `sm`; el foco vuelve al
 * botón que lo abrió. Quien lo usa le pone una `key` nueva en cada apertura para que arranque en la lista.
 */
export function CopySetDialog({ open, restoreFocusRef, onClose, ...panel }: CopySetDialogProps) {
  const titleId = useId();
  return (
    <ModalDialog open={open} variant="center" labelledBy={titleId} restoreFocusRef={restoreFocusRef} onClose={onClose}>
      <div className="flex max-h-[min(760px,calc(100dvh-24px))] flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-2">
          <h2 id={titleId} className="font-display text-xl leading-tight font-semibold">
            Copiar el set de otro personaje
          </h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className={`grid size-12 shrink-0 place-items-center border border-line-strong ${FOCUS_RING}`}>
            <CloseIcon className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
          <CopySetPanel {...panel} onClose={onClose} />
        </div>
      </div>
    </ModalDialog>
  );
}

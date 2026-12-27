"use client";

import { useId, useRef } from "react";
import { flushSync } from "react-dom";
import { FOCUS_RING } from "../../../core/utils/ui";
import { usePublishDraft } from "../hooks/usePublishDraft";
import type { SummaryDraft, SummaryList } from "../interfaces/summary-draft.interface";
import { MAX_SUMMARY_POINTS } from "../utils/publish-request";
import {
  addPoint,
  clearSummary,
  isSummaryEmpty,
  MAX_SUMMARY_POINT_LENGTH,
  normalizeSummary,
  pointLength,
  removePoint,
  setPoint,
  summaryError,
  toSummaryRequest,
} from "../utils/summary-draft";
import { ClearDraftButton } from "./ClearDraftButton";
import { PANEL_BUTTON } from "./panel-ui";
import { PublishBar } from "./PublishBar";

interface ColumnCopy {
  title: string;
  /** Nombre de un punto: "Pro" o "Contra". */
  noun: string;
  sign: string;
  signClass: string;
}

const COLUMNS: readonly (ColumnCopy & { list: SummaryList })[] = [
  { list: "pros", title: "Pros", noun: "Pro", sign: "+", signClass: "text-brass" },
  { list: "cons", title: "Contras", noun: "Contra", sign: "−", signClass: "text-(--admin-error)" },
];

interface PointColumnProps extends ColumnCopy {
  points: string[];
  onAdd: () => void;
  onChange: (index: number, text: string) => void;
  onRemove: (index: number) => void;
}

function PointColumn({
  title,
  noun,
  sign,
  signClass,
  points,
  onAdd,
  onChange,
  onRemove,
}: PointColumnProps) {
  const id = useId();
  const addRef = useRef<HTMLButtonElement>(null);

  // flushSync: el destino del foco tiene que existir antes de moverlo.
  const add = () => {
    flushSync(onAdd);
    document.getElementById(`${id}-${points.length}`)?.focus();
  };

  const remove = (index: number) => {
    flushSync(() => onRemove(index));
    addRef.current?.focus();
  };

  return (
    <section aria-labelledby={`${id}-titulo`} className="min-w-0">
      <h2
        id={`${id}-titulo`}
        className="mb-3.5 font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em]"
      >
        {title}
      </h2>

      {points.length > 0 ? (
        <ul>
          {points.map((point, index) => (
            <li
              key={index}
              className="mb-2 grid grid-cols-[22px_minmax(0,1fr)_44px] items-center gap-x-2 gap-y-1"
            >
              <span
                aria-hidden="true"
                className={`text-center font-mono text-[1.3rem] font-semibold ${signClass}`}
              >
                {sign}
              </span>
              {/* Sin maxLength: cortaría en silencio un texto pegado. Al publicar se avisa si se pasa. */}
              <input
                id={`${id}-${index}`}
                value={point}
                onChange={(event) => onChange(index, event.target.value)}
                autoComplete="off"
                aria-label={`${noun} ${index + 1}`}
                aria-describedby={`${id}-${index}-cuenta`}
                className={`h-11 w-full min-w-0 rounded-xs border border-line-strong bg-hull px-3 text-ivory hover:border-brass ${FOCUS_RING}`}
              />
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label={`Quitar ${noun.toLowerCase()} ${index + 1}`}
                title={`Quitar ${noun.toLowerCase()} ${index + 1}`}
                className={`grid size-11 place-items-center rounded-xs border border-line text-soft hover:border-brass hover:text-ivory ${FOCUS_RING}`}
              >
                <svg
                  viewBox="0 0 18 18"
                  aria-hidden="true"
                  strokeLinecap="round"
                  className="size-[18px] fill-none stroke-current stroke-[1.8]"
                >
                  <path d="M4 4l10 10M14 4L4 14" />
                </svg>
              </button>
              <span
                id={`${id}-${index}-cuenta`}
                className={`col-start-2 font-mono text-[13px] ${
                  pointLength(point) > MAX_SUMMARY_POINT_LENGTH ? "text-(--admin-error)" : "text-mute"
                }`}
              >
                {pointLength(point)}/{MAX_SUMMARY_POINT_LENGTH}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 border border-dashed border-line-strong px-5 py-7 text-center text-mute">
          Sin {title.toLowerCase()}.
        </p>
      )}

      {points.length < MAX_SUMMARY_POINTS ? (
        <button ref={addRef} type="button" onClick={add} className={PANEL_BUTTON}>
          Agregar {noun.toLowerCase()}
        </button>
      ) : (
        <p className="text-sm text-mute">Llegaste al máximo de {MAX_SUMMARY_POINTS}.</p>
      )}
    </section>
  );
}

interface SummaryEditorProps {
  characterId: number;
  /** Solo se leen al montar: la página identifica el editor por personaje y sección. */
  initial: SummaryDraft;
  version: string;
}

export function SummaryEditor({ characterId, initial, version }: SummaryEditorProps) {
  const { draft, update, bar, clear } = usePublishDraft({
    initial,
    version,
    isEmpty: isSummaryEmpty,
    empty: clearSummary,
    toRequest: (sent, sentVersion) => toSummaryRequest(characterId, sent, sentVersion),
    normalize: normalizeSummary,
    validate: summaryError,
    clearConfirm: { title: "¿Borrar el resumen?", confirmLabel: "Borrar resumen" },
  });

  return (
    <>
      <div className="grid grid-cols-1 gap-9 min-[701px]:grid-cols-2">
        {COLUMNS.map(({ list, ...copy }) => (
          <PointColumn
            key={list}
            {...copy}
            points={draft[list]}
            onAdd={() => update((current) => addPoint(current, list))}
            onChange={(index, text) => update((current) => setPoint(current, list, index, text))}
            onRemove={(index) => update((current) => removePoint(current, list, index))}
          />
        ))}
      </div>
      <ClearDraftButton label="Vaciar resumen" {...clear} />
      <PublishBar {...bar} />
    </>
  );
}

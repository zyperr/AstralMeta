"use client";

import { useId, useRef, type CSSProperties } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { MaterialEnemy } from "../interfaces/material.interface";
import { worldsLabel } from "../utils/material.utils";
import { EnemyPortrait } from "./EnemyPortrait";
import {
  ElementChipList,
  FormSetItem,
  RankBadge,
  ResistanceList,
  visibleResistances,
} from "./EnemyBits";

const SECTION_TITLE = "text-xs tracking-wide text-mute uppercase";

/**
 * Botón "Detalles" y el `<dialog>` modal con la ficha completa del enemigo. Se abre con `showModal()`:
 * el navegador atrapa el foco, cierra con Esc y, al cerrar, devuelve el foco al botón que lo abrió.
 * También se cierra con la "×" o pulsando fuera del panel (el clic debe empezar y terminar en el
 * fondo, para que seleccionar texto y soltar fuera no lo cierre). El contenido va en el HTML del
 * servidor aunque el diálogo esté cerrado.
 */
export function EnemyDetailsDialog({ enemy }: { enemy: MaterialEnemy }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOnBackdrop = useRef(false);
  const titleId = useId();
  const resistances = visibleResistances(enemy);
  const hasWeaknesses = enemy.weaknesses.length > 0;

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
        className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 px-2 text-sm text-mute transition-colors hover:text-ivory ${FOCUS_RING}`}
      >
        Detalles
        <span aria-hidden="true">›</span>
      </button>

      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onPointerDown={(event) => {
          pressedOnBackdrop.current = event.target === event.currentTarget;
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget && pressedOnBackdrop.current) {
            ref.current?.close();
          }
          pressedOnBackdrop.current = false;
        }}
        style={{ "--cut": "14px" } as CSSProperties}
        className="pop-in chamfer m-auto max-h-[85dvh] w-[min(36rem,calc(100vw-2rem))] max-w-none bg-line-strong p-px text-soft backdrop:bg-void/80 backdrop:backdrop-blur-sm open:flex"
      >
        <div className="chamfer flex min-h-0 min-w-0 flex-1 flex-col bg-hull-2">
          <div className="flex items-start gap-3 p-5 pb-4">
            <EnemyPortrait icon={enemy.icon} name={enemy.name} size={64} />
            <div className="grid min-w-0 flex-1 justify-items-start gap-1.5">
              <h3
                id={titleId}
                className="font-body text-lg font-semibold break-words text-ivory"
              >
                {enemy.name}
              </h3>
              <RankBadge rank={enemy.rank} />
            </div>
            <button
              type="button"
              aria-label="Cerrar"
              onClick={() => ref.current?.close()}
              className={`-mt-2 -mr-2 grid size-10 flex-none cursor-pointer place-items-center text-xl leading-none text-mute transition-colors hover:text-ivory ${FOCUS_RING}`}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain border-t border-line p-5 text-sm">
            {(hasWeaknesses || enemy.weaknessesVary) && (
              <section className="grid gap-2">
                <h4 className={SECTION_TITLE}>
                  {enemy.weaknessesVary
                    ? "Debilidades comunes"
                    : enemy.weaknesses.length === 1
                      ? "Debilidad"
                      : "Debilidades"}
                </h4>
                {hasWeaknesses ? (
                  <ElementChipList ids={enemy.weaknesses} />
                ) : (
                  <p className="text-mute">Varían según la forma.</p>
                )}
              </section>
            )}

            {enemy.worlds.length > 0 && (
              <section className="grid gap-2">
                <h4 className={SECTION_TITLE}>Dónde aparece</h4>
                <p>Universo Simulado · {worldsLabel(enemy.worlds)}</p>
              </section>
            )}

            {enemy.description.length > 0 && (
              <section className="grid gap-2">
                <h4 className={SECTION_TITLE}>Descripción</h4>
                {enemy.description.map((paragraph, i) => (
                  <p key={i} className="break-words">
                    {paragraph}
                  </p>
                ))}
              </section>
            )}

            {resistances.length > 0 && (
              <section className="grid gap-2">
                <h4 className={SECTION_TITLE}>Resistencias</h4>
                <ResistanceList resistances={resistances} />
              </section>
            )}

            {enemy.formSets.length > 0 && (
              <section className="grid gap-2">
                <h4 className={SECTION_TITLE}>Según la forma</h4>
                <ul className="grid gap-3">
                  {enemy.formSets.map((set) => (
                    <FormSetItem
                      key={set.forms.join("|")}
                      set={set}
                      showWeaknesses={enemy.weaknessesVary}
                      showResistances={enemy.resistancesVary}
                    />
                  ))}
                </ul>
              </section>
            )}

            {enemy.forms.length > 1 && (
              <p className="text-xs break-words text-mute">Incluye: {enemy.forms.join(", ")}</p>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

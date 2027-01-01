"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { SegmentedControl } from "../../../core/components/SegmentedControl";
import { Stars } from "../../../core/components/Stars";
import { OkIcon, WarnIcon } from "../../../core/components/StatusIcons";
import { SECONDARY_BUTTON } from "../../../core/utils/form-ui";
import { RELIC_SLOT_LABEL, type RelicSlot } from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { DraftAction, DraftRelic, RecommendedRelics, RelicCatalog, RelicTrim } from "../interfaces/character-editor.interface";
import type { PlayerRelic } from "../interfaces/player-character.interface";
import {
  affixLabel,
  bestPiece,
  isPlanarSlot,
  jumpSub,
  MAX_SUBSTATS,
  MAX_UPGRADES,
  mainOptions,
  mainValue,
  pieceOf,
  rarityChoices,
  recommendedRelic,
  setOf,
  setsForSlot,
  stepSub,
  stripBase,
  subOptions,
  subRoom,
  subValues,
  subValue,
  upgradeBudget,
} from "../utils/relic-rules";
import { createHoldRepeat, type HoldRepeat } from "../utils/hold-repeat";
import { formatStatValue } from "../utils/stat-format";
import { CatalogImage } from "./CatalogImage";
import { Hint, NO_DATA, Note, NOTE_SLOT, ROW_BUTTON } from "./EditorPanels";
import { ArrowIcon, CopyIcon, MinusIcon, PlusIcon } from "./GameIcons";
import { LevelField } from "./LevelField";
import { RelicPanel } from "./SlotPanels";

/** Una pieza de otro personaje guardado, para copiarla (R41). */
export interface CopySource {
  characterId: number;
  name: string;
  icon: string | null;
  relic: PlayerRelic;
  draft: DraftRelic;
}

type View = { kind: "piece" } | { kind: "set" } | { kind: "main" } | { kind: "sub"; index: number } | { kind: "copy" };

interface RelicEditorProps {
  slot: RelicSlot;
  /** La pieza del borrador; undefined si la ranura está vacía. */
  relic: DraftRelic | undefined;
  /** La misma pieza como se ve (nombre, set y valores). */
  view: PlayerRelic | undefined;
  catalog: RelicCatalog;
  recommended: RecommendedRelics;
  /** Lo que se recortó al cambiar la rareza, mientras esa pieza no cambie de set o rareza. */
  trim: RelicTrim | undefined;
  /** Piezas de esta ranura en otros personajes guardados. */
  sources: CopySource[];
  dispatch: (action: DraftAction) => void;
}

const STEP_BUTTON = `grid size-12 shrink-0 place-items-center rounded-xs border border-line-strong text-ivory transition-colors hover:border-brass hover:text-brass aria-disabled:cursor-default aria-disabled:text-faint aria-disabled:hover:border-line-strong aria-disabled:hover:text-faint ${FOCUS_RING}`;
const BADGE = "shrink-0 border border-line-strong px-2 py-0.5 text-xs text-brass";
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const listOf = (items: string[]) => (items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`);

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`-ml-2 inline-flex min-h-12 items-center gap-1 self-start px-2 text-sm font-semibold text-brass ${FOCUS_RING}`}>
      <ArrowIcon direction="back" />
      Volver a la pieza
    </button>
  );
}

/** El texto de lo recortado al cambiar la rareza. */
export function trimText(trim: RelicTrim): string {
  const parts = [
    trim.level && `el nivel bajó de +${trim.level.from} a +${trim.level.to}`,
    trim.subs > 0 && `se ${trim.subs === 1 ? "quitó" : "quitaron"} ${plural(trim.subs, "substat", "substats")}`,
    trim.upgrades > 0 && `se ${trim.upgrades === 1 ? "quitó" : "quitaron"} ${plural(trim.upgrades, "mejora", "mejoras")}`,
    trim.main && "el stat principal cambió porque no existe en esa rareza",
  ].filter((part): part is string => Boolean(part));
  return `Al pasar a ${trim.rarity} estrellas: ${listOf(parts)}.`;
}

/** Sets de la ranura: de caverna en las cuatro primeras, planares en esfera y cuerda. */
export function SetList({
  slot,
  catalog,
  current,
  recommendedId,
  onPick,
}: {
  slot: RelicSlot;
  catalog: RelicCatalog;
  current: number | null;
  recommendedId: number | null;
  onPick: (setId: number) => void;
}) {
  const sets = setsForSlot(catalog, slot);
  const ordered = [...sets.filter((s) => s.id === recommendedId), ...sets.filter((s) => s.id !== recommendedId)];
  return (
    <div className="flex flex-col gap-3">
      <Hint>{isPlanarSlot(slot) ? "Ornamentos planares: bonus de 2 piezas." : "Reliquias de caverna: bonus de 2 y 4 piezas."}</Hint>
      <ul className="flex flex-col gap-2">
        {ordered.map((set) => {
          const rarity = rarityChoices(catalog, set.id, slot)[0];
          const piece = rarity === undefined ? null : bestPiece(catalog, set.id, slot, rarity);
          return (
            <li key={set.id}>
              <button type="button" aria-pressed={set.id === current} onClick={() => onPick(set.id)} className={ROW_BUTTON}>
                <CatalogImage src={piece?.icon ?? set.icon} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-tight font-semibold break-words">{set.name}</span>
                  {piece && <span className="block text-xs text-soft break-words">{piece.name}</span>}
                </span>
                {set.id === recommendedId && <span className={BADGE}>Recomendado</span>}
                {set.id === current && <OkIcon className="size-4 text-brass" />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Stats principales posibles de esa pieza, con su valor al nivel actual. */
export function MainList({
  catalog,
  relic,
  recommended,
  onPick,
}: {
  catalog: RelicCatalog;
  relic: DraftRelic;
  recommended: readonly string[];
  onPick: (affixId: number) => void;
}) {
  const piece = pieceOf(catalog, relic.id);
  const options = piece ? mainOptions(catalog, piece) : [];
  return (
    <div className="flex flex-col gap-3">
      <Hint>Solo los que existen para esta pieza. El valor es el de +{relic.level}.</Hint>
      <ul className="flex flex-col gap-2">
        {options.map((option) => (
          <li key={option.affixId}>
            <button type="button" aria-pressed={option.affixId === relic.main} onClick={() => onPick(option.affixId)} className={ROW_BUTTON}>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-tight font-semibold">{affixLabel(option)}</span>
                <span className="font-mono text-sm text-soft">{formatStatValue({ property: option.property, value: mainValue(option, relic.level), isPercent: option.isPercent })}</span>
              </span>
              {recommended.includes(option.property) && <span className={BADGE}>Recomendado</span>}
              {option.affixId === relic.main && <OkIcon className="size-4 text-brass" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Elegir el stat de un substat: sin el principal ni los que ya están en otro lugar. */
export function SubPicker({
  catalog,
  relic,
  index,
  onPick,
  onRemove,
}: {
  catalog: RelicCatalog;
  relic: DraftRelic;
  index: number;
  onPick: (affixId: number) => void;
  onRemove: () => void;
}) {
  const piece = pieceOf(catalog, relic.id);
  const main = piece ? mainOptions(catalog, piece).find((m) => m.affixId === relic.main) : undefined;
  const used = new Set(relic.subs.filter((_, i) => i !== index).map((s) => s.affixId));
  const options = (piece ? subOptions(catalog, piece) : []).filter((a) => !used.has(a.affixId) && a.property !== (main && stripBase(main.property)));
  const current = relic.subs[index];
  return (
    <div className="flex flex-col gap-3">
      <Hint>No aparecen el stat principal ni los que ya usaste.</Hint>
      <ul className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <li key={option.affixId}>
            <button type="button" aria-pressed={current?.affixId === option.affixId} onClick={() => onPick(option.affixId)} className={`${ROW_BUTTON} justify-center text-center`}>
              <span className="text-[15px] font-semibold">{affixLabel(option)}</span>
            </button>
          </li>
        ))}
      </ul>
      {current && (
        <button type="button" onClick={onRemove} className={SECONDARY_BUTTON}>
          Quitar este substat
        </button>
      )}
    </div>
  );
}

/** Piezas de esta ranura de otros personajes guardados: se copian, no se comparten (R41). */
export function CopyList({
  slot,
  catalog,
  sources,
  onPick,
}: {
  slot: RelicSlot;
  catalog: RelicCatalog;
  sources: CopySource[];
  onPick: (source: CopySource) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Hint>Se copia la pieza de esta misma ranura. No es un inventario: la copia queda independiente.</Hint>
      {sources.length === 0 ? (
        <Note>Ninguno de tus otros personajes guardados tiene una pieza en {RELIC_SLOT_LABEL[slot]}.</Note>
      ) : (
        <ul className="flex flex-col gap-2">
          {sources.map((source) => {
            const usable = Boolean(pieceOf(catalog, source.draft.id));
            const main = source.relic.main;
            const mainText = main.noData ? NO_DATA : (affixLabel({ property: main.property ?? "", name: main.name ?? NO_DATA, isPercent: Boolean(main.isPercent) }));
            const subs = source.relic.subs.length;
            return (
              <li key={source.characterId}>
                <button
                  type="button"
                  aria-disabled={!usable}
                  onClick={() => usable && onPick(source)}
                  className={`${ROW_BUTTON} aria-disabled:cursor-default aria-disabled:hover:border-line`}
                >
                  <CatalogImage src={source.icon} size={48} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] leading-tight font-semibold break-words">{source.name}</span>
                    <span className="block text-xs text-soft break-words">{source.relic.set?.name ?? NO_DATA}</span>
                    <span className="block text-xs text-soft">
                      {usable ? `${mainText} · +${source.relic.level} · ${subs === 0 ? "sin substats" : plural(subs, "substat", "substats")}` : "Sin datos todavía: no se puede copiar."}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * La línea de mejoras (L24, L26, L50): cuántas hay, cuántas faltan o sobran, y por qué + no sube más cuando se
 * llegó al tope. Nunca impide guardar por faltar. Es el texto al que apuntan los botones deshabilitados.
 */
function UpgradeStatus({ id, rarity, relic }: { id: string; rarity: number; relic: DraftRelic }) {
  const budget = upgradeBudget(rarity, relic.level, relic.subs);
  const missingSubs = Math.max(0, budget.maxSubs - relic.subs.length);
  const missing = Math.max(0, budget.cap - budget.used);
  let status: string;
  if (budget.used > budget.cap) {
    const extra = budget.used - budget.cap;
    status = `${extra === 1 ? "Sobra 1 mejora" : `Sobran ${extra} mejoras`}: a +${relic.level} caben ${budget.cap}. Bajá las mejoras de un substat o subí el nivel de la pieza.`;
  } else if (missing === 0 && missingSubs === 0) {
    status = `Llegaste al tope: a +${relic.level} caben ${budget.cap} ${budget.cap === 1 ? "mejora" : "mejoras"}. Para subir un valor más, bajá las mejoras de otro substat.`;
  } else if (missing === 0) {
    status = `Llegaste al tope: a +${relic.level} caben ${budget.cap} ${budget.cap === 1 ? "mejora" : "mejoras"}. Te ${missingSubs === 1 ? "falta" : "faltan"} ${plural(missingSubs, "substat", "substats")} por cargar. Podés guardar igual.`;
  } else {
    const parts = [missingSubs > 0 && plural(missingSubs, "substat", "substats"), plural(missing, "mejora", "mejoras")].filter(Boolean);
    status = `Te ${missingSubs + missing === 1 ? "falta" : "faltan"} ${parts.join(" y ")} por cargar. Podés guardar igual.`;
  }
  const over = budget.used > budget.cap;
  return (
    <div className="flex min-h-[6.5rem] flex-col gap-0.5">
      <p className={`flex items-center gap-1.5 font-mono text-sm font-semibold ${over ? "text-error" : "text-brass"}`}>
        {over && <WarnIcon className="size-4 shrink-0" />}
        Mejoras {budget.used} de {budget.cap}
        {budget.capIfFewer !== null && (
          <span className="font-body text-xs font-normal text-soft">
            ({budget.capIfFewer} si la pieza empezó con {plural(rarity - 2, "substat", "substats")})
          </span>
        )}
      </p>
      <p id={id} className="text-sm leading-normal text-soft">
        {status}
      </p>
    </div>
  );
}

interface SubRowProps {
  relic: DraftRelic;
  index: number;
  catalog: RelicCatalog;
  /** El texto de `UpgradeStatus`: por qué un + o una opción de "Mejoras" no se puede usar. */
  reasonId: string;
  onPick: () => void;
  dispatch: (action: DraftAction) => void;
}

/** Un botón - o + que repite mientras se mantiene apretado (L50) y aplica un solo paso con un toque. */
function StepButton({
  label,
  disabled,
  describedBy,
  step,
  children,
}: {
  label: string;
  /** Sin margen: `aria-disabled` (no `disabled`) para que el foco no se pierda. */
  disabled: boolean;
  describedBy?: string;
  /** Aplica un paso sobre lo último y dice si se aplicó. */
  step: () => boolean;
  children: ReactNode;
}) {
  const latest = useRef(step);
  const hold = useRef<HoldRepeat | null>(null);
  useEffect(() => {
    latest.current = step;
  });
  // Se arma y se desarma con el botón: al desmontar (por ejemplo al cerrar la hoja con el botón apretado) no
  // queda ningún temporizador.
  useEffect(() => {
    const repeat = createHoldRepeat({ step: () => latest.current() });
    hold.current = repeat;
    return () => {
      repeat.release();
      hold.current = null;
    };
  }, []);
  const release = () => hold.current?.release();
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={disabled || undefined}
      aria-describedby={disabled ? describedBy : undefined}
      onPointerDown={(event) => {
        if (event.button === 0) hold.current?.press();
      }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => hold.current?.click(event.detail)}
      className={`${STEP_BUTTON} touch-manipulation select-none`}
    >
      {children}
    </button>
  );
}

/** Un substat: el stat (se toca para cambiarlo), su valor entre - y + y "Mejoras" de 0 a 5 (R39, L24, L50). */
function SubRow({ relic, index, catalog, reasonId, onPick, dispatch }: SubRowProps) {
  const sub = relic.subs[index];
  const piece = pieceOf(catalog, relic.id);
  const affix = piece ? subOptions(catalog, piece).find((a) => a.affixId === sub.affixId) : undefined;
  // Lo último, para que una repetición no use un valor viejo.
  const latest = useRef({ relic, sub, affix, piece });
  useEffect(() => {
    latest.current = { relic, sub, affix, piece };
  });
  if (!affix || !piece) {
    return (
      <li className="flex min-h-12 items-center gap-3 border border-line bg-hull px-3 py-2">
        <span className="flex-1 text-[15px] font-semibold">{NO_DATA}</span>
        <span className="text-xs text-mute">Afijo {sub.affixId}</span>
      </li>
    );
  }
  const label = affixLabel(affix);
  const room = subRoom(piece.rarity, relic.level, relic.subs, index);
  const values = subValues(affix);
  const current = subValue(affix, sub.count, sub.steps);
  const valueIndex = values.findIndex((v) => Math.abs(v.value - current) < 1e-9);
  const first = valueIndex === 0;
  const last = valueIndex === values.length - 1;
  const blockedUp = last || stepSub(sub, affix, 1, room) === sub;
  const upgrades = Math.min(MAX_UPGRADES, Math.max(0, sub.count - 1));
  const shown = formatStatValue({ property: affix.property, value: current, isPercent: affix.isPercent });

  /** Un paso (o un salto de una mejora entera) sobre lo último; devuelve si se aplicó. */
  const apply = (kind: "step" | "jump", delta: 1 | -1): boolean => {
    const now = latest.current;
    if (!now.affix || !now.piece) return false;
    const limit = subRoom(now.piece.rarity, now.relic.level, now.relic.subs, index);
    const before = now.sub;
    const next = kind === "step" ? stepSub(before, now.affix, delta, limit) : jumpSub(before, now.affix, delta, limit);
    if (next === before) return false;
    dispatch({ type: kind === "step" ? "relic-sub-step" : "relic-sub-jump", slot: relic.slot, index, delta });
    return true;
  };

  return (
    <li className="flex flex-col gap-2 border border-line bg-hull p-2.5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-focus={`sub-${index}`}
          onClick={onPick}
          aria-label={`Cambiar el substat ${label}`}
          className={`flex min-h-12 min-w-0 flex-1 flex-col justify-center px-1 text-left hover:text-brass ${FOCUS_RING}`}
        >
          <span className="text-[15px] leading-tight font-semibold">{label}</span>
          <span className="text-xs text-soft">{upgrades === 0 ? "Sin mejoras" : plural(upgrades, "mejora", "mejoras")}</span>
        </button>
        <StepButton label={`Bajar ${label} al valor posible anterior`} disabled={first} step={() => apply("step", -1)}>
          <MinusIcon />
        </StepButton>
        <output
          tabIndex={0}
          role="spinbutton"
          aria-label={`Valor de ${label}`}
          aria-valuenow={valueIndex}
          aria-valuemin={0}
          aria-valuemax={values.length - 1}
          aria-valuetext={shown ?? undefined}
          onKeyDown={(event) => {
            const keys: Record<string, ["step" | "jump", 1 | -1]> = {
              PageUp: ["jump", 1],
              PageDown: ["jump", -1],
              ArrowUp: ["step", 1],
              ArrowDown: ["step", -1],
            };
            const action = keys[event.key];
            if (!action) return;
            event.preventDefault();
            apply(...action);
          }}
          className={`min-w-[4.5rem] px-1 text-center font-mono text-[17px] font-semibold text-brass ${FOCUS_RING}`}
        >
          {shown}
        </output>
        <StepButton label={`Subir ${label} al valor posible siguiente`} disabled={blockedUp} describedBy={reasonId} step={() => apply("step", 1)}>
          <PlusIcon />
        </StepButton>
      </div>
      <SegmentedControl
        label={`Mejoras de ${label}`}
        value={String(upgrades)}
        describedBy={reasonId}
        options={Array.from({ length: MAX_UPGRADES + 1 }, (_, n) => ({
          value: String(n),
          text: String(n),
          name: `${n} ${n === 1 ? "mejora" : "mejoras"} de ${label}`,
          disabled: n > upgrades && n > room,
        }))}
        onChange={(value) => dispatch({ type: "relic-sub-upgrades", slot: relic.slot, index, upgrades: Number(value) })}
        className="grid grid-cols-6 [&>button]:min-h-12"
      />
    </li>
  );
}

const sameRelic = (a: DraftRelic | null, b: DraftRelic | undefined) => Boolean(a && b && JSON.stringify(a) === JSON.stringify(b));

/**
 * Panel de una reliquia (T10b, Diseño T10): set, rareza, nivel con el tope de la rareza, principal y hasta 4
 * substats; copiar de otro personaje, restaurar la recomendada y quitar. Las listas se abren en el mismo panel
 * y el foco vuelve al botón que las abrió.
 */
export function RelicEditor({ slot, relic, view, catalog, recommended, trim, sources, dispatch }: RelicEditorProps) {
  const reasonId = useId();
  const [screen, setScreen] = useState<View>({ kind: "piece" });
  const [note, setNote] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const focusKey = useRef<string | null>(null);

  // Al cambiar de lista, el foco va al primer control de la nueva o vuelve al botón que la abrió. Corre en cada
  // render porque "Quitar pieza" y "Restaurar recomendada" desaparecen sin cambiar de lista; sin `focusKey` no hace nada.
  useEffect(() => {
    const key = focusKey.current;
    if (!key) return;
    focusKey.current = null;
    const target = rootRef.current?.querySelector<HTMLElement>(key === "first" ? "button" : `[data-focus="${key}"]`);
    target?.focus();
  });

  const open = (next: View) => {
    focusKey.current = "first";
    setScreen(next);
  };
  const back = (from: string) => {
    focusKey.current = from;
    setScreen({ kind: "piece" });
  };

  const piece = relic ? pieceOf(catalog, relic.id) : undefined;
  const set = piece ? setOf(catalog, piece.setId) : undefined;
  const recommendedSet = isPlanarSlot(slot) ? recommended.planar : recommended.cavern;
  const recommendedPiece = recommendedRelic(catalog, slot, recommended);
  const mainRec = recommended.mainStats[slot] ?? [];

  const pickSet = (setId: number) => {
    setNote(null);
    dispatch({ type: "relic-set", slot, setId });
    back("set");
  };
  const copyButton = (
    <button type="button" data-focus="copy" onClick={() => open({ kind: "copy" })} className={SECONDARY_BUTTON}>
      <CopyIcon className="size-4" />
      Copiar de otro personaje
    </button>
  );

  let content;
  if (screen.kind === "copy") {
    content = (
      <>
        <BackButton onClick={() => back("copy")} />
        <h3 className="font-body text-lg font-semibold">Copiar de otro personaje</h3>
        <CopyList
          slot={slot}
          catalog={catalog}
          sources={sources}
          onPick={(source) => {
            dispatch({ type: "relic-copy", slot, relic: source.draft });
            setNote(`Copiaste la pieza de ${source.name}. Es una copia: si la cambiás, la de ${source.name} no cambia.`);
            back("set");
          }}
        />
      </>
    );
  } else if (screen.kind === "set" || !relic) {
    content = (
      <>
        {relic ? (
          <BackButton onClick={() => back("set")} />
        ) : (
          <>
            <Note>Esta ranura está vacía. Elegí un set, usá la recomendada o copiá la pieza de otro personaje.</Note>
            {recommendedPiece && recommendedSet && (
              <button
                type="button"
                onClick={() => {
                  focusKey.current = "set";
                  dispatch({ type: "relic-recommended", slot });
                }}
                className={SECONDARY_BUTTON}
              >
                Usar la recomendada: {recommendedSet.name}
              </button>
            )}
            {copyButton}
          </>
        )}
        <h3 className="font-body text-lg font-semibold">{relic ? "Cambiar el set" : "Elegí el set"}</h3>
        <SetList slot={slot} catalog={catalog} current={piece?.setId ?? null} recommendedId={recommendedSet?.setId ?? null} onPick={pickSet} />
      </>
    );
  } else if (screen.kind === "main") {
    content = (
      <>
        <BackButton onClick={() => back("main")} />
        <h3 className="font-body text-lg font-semibold">Stat principal</h3>
        <MainList
          catalog={catalog}
          relic={relic}
          recommended={mainRec}
          onPick={(affixId) => {
            dispatch({ type: "relic-main", slot, affixId });
            back("main");
          }}
        />
      </>
    );
  } else if (screen.kind === "sub") {
    const { index } = screen;
    const returnTo = index < relic.subs.length ? `sub-${index}` : `sub-${relic.subs.length}`;
    content = (
      <>
        <BackButton onClick={() => back(returnTo)} />
        <h3 className="font-body text-lg font-semibold">Substat {index + 1}</h3>
        <SubPicker
          catalog={catalog}
          relic={relic}
          index={index}
          onPick={(affixId) => {
            dispatch({ type: "relic-sub", slot, index, affixId });
            back(`sub-${Math.min(index, relic.subs.length)}`);
          }}
          onRemove={() => {
            dispatch({ type: "relic-sub-remove", slot, index });
            back(`sub-${Math.max(0, index - 1)}`);
          }}
        />
      </>
    );
  } else if (!piece) {
    // Guardada pero fuera del catálogo: se ve lo guardado y se puede cambiar o quitar (no se guarda así).
    content = (
      <>
        <Note>AstralMeta todavía no tiene esta pieza (id {relic.id}). No se puede guardar así: elegí otro set o quitala.</Note>
        <RelicPanel relic={view} />
        <button type="button" data-focus="set" onClick={() => open({ kind: "set" })} className={SECONDARY_BUTTON}>
          Elegir otro set
        </button>
        <button
          type="button"
          onClick={() => {
            focusKey.current = "first";
            dispatch({ type: "relic-remove", slot });
          }}
          className={SECONDARY_BUTTON}
        >
          Quitar pieza
        </button>
      </>
    );
  } else {
    const rarities = rarityChoices(catalog, piece.setId, slot);
    const main = view?.main;
    const budget = upgradeBudget(piece.rarity, relic.level, relic.subs);
    const rows = Math.min(MAX_SUBSTATS, Math.max(relic.subs.length, budget.maxSubs));
    const notice = trim ? trimText(trim) : note;
    content = (
      <>
        <button type="button" data-focus="set" onClick={() => open({ kind: "set" })} className={`${ROW_BUTTON} min-h-16`}>
          <CatalogImage src={piece.icon} size={48} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] leading-tight font-semibold break-words">{set?.name ?? NO_DATA}</span>
            <span className="block text-xs text-soft break-words">{piece.name}</span>
            <Stars count={piece.rarity} size={12} className="text-gold" />
          </span>
          <span className="inline-flex items-center gap-1 text-sm text-brass">
            Set
            <ArrowIcon direction="right" className="size-4" />
          </span>
        </button>

        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-semibold text-soft">Rareza</p>
          <SegmentedControl
            label="Rareza"
            value={String(piece.rarity)}
            options={rarities.map((r) => ({ value: String(r), text: `${r}★`, name: `${r} estrellas` }))}
            onChange={(value) => {
              setNote(null);
              dispatch({ type: "relic-rarity", slot, rarity: Number(value) });
            }}
            className={`grid [&>button]:min-h-12 ${["grid-cols-1", "grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4"][rarities.length]}`}
          />
        </div>
        <LevelField label="Nivel de la pieza" value={relic.level} min={0} max={piece.maxLevel} prefix="+" onCommit={(level) => dispatch({ type: "relic-level", slot, level })} />

        {/* Debajo de rareza y nivel y con alto fijo: el aviso no mueve lo que se está tocando (L11). */}
        <div className={NOTE_SLOT}>
          {notice ? <Note>{notice}</Note> : <Hint>Cambiar la rareza conserva los substats y ajusta el nivel y las mejoras a lo que admite.</Hint>}
        </div>

        <button type="button" data-focus="main" onClick={() => open({ kind: "main" })} className={ROW_BUTTON}>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-soft">Stat principal</span>
            <span className="block text-[15px] leading-tight font-semibold">
              {main && !main.noData ? affixLabel({ property: main.property ?? "", name: main.name ?? NO_DATA, isPercent: Boolean(main.isPercent) }) : NO_DATA}
            </span>
          </span>
          <span className="font-mono text-[17px] font-semibold text-brass">{main ? (formatStatValue(main) ?? "—") : "—"}</span>
          <span className="inline-flex items-center gap-1 text-sm text-brass">
            Cambiar
            <ArrowIcon direction="right" className="size-4" />
          </span>
        </button>

        <section className="flex flex-col gap-2.5" aria-label="Substats">
          <h3 className="font-body text-lg font-semibold">Substats</h3>
          <UpgradeStatus id={reasonId} rarity={piece.rarity} relic={relic} />
          <Hint>Tocá el stat para elegirlo y usá - y + para recorrer los valores posibles del juego. Mantené apretado - o + para repetir; con teclado, Av Pág y Re Pág saltan una mejora entera.</Hint>
          <ul className="flex flex-col gap-2">
            {Array.from({ length: rows }, (_, index) =>
              index < relic.subs.length ? (
                <SubRow key={`${index}-${relic.subs[index].affixId}`} relic={relic} index={index} catalog={catalog} reasonId={reasonId} onPick={() => open({ kind: "sub", index })} dispatch={dispatch} />
              ) : (
                <li key={`empty-${index}`}>
                  <button
                    type="button"
                    data-focus={`sub-${index}`}
                    onClick={() => open({ kind: "sub", index })}
                    className={`flex min-h-12 w-full items-center gap-2 border border-dashed border-line-strong px-3 text-left text-sm text-soft hover:border-brass hover:text-brass ${FOCUS_RING}`}
                  >
                    <PlusIcon className="size-4" />
                    Elegí un substat
                  </button>
                </li>
              ),
            )}
          </ul>
        </section>

        <div className="flex flex-col gap-3">
          {copyButton}
          {recommendedPiece && !sameRelic(recommendedPiece, relic) && (
            <button
              type="button"
              onClick={() => {
                setNote(null);
                focusKey.current = "set";
                dispatch({ type: "relic-recommended", slot });
              }}
              className={SECONDARY_BUTTON}
            >
              Restaurar recomendada
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setNote(null);
              focusKey.current = "first";
              dispatch({ type: "relic-remove", slot });
            }}
            className={SECONDARY_BUTTON}
          >
            Quitar pieza
          </button>
        </div>
      </>
    );
  }

  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      {content}
    </div>
  );
}

"use client";

import { type ReactNode, useState } from "react";
import { SegmentedControl } from "../../../core/components/SegmentedControl";
import { Stars } from "../../../core/components/Stars";
import { OkIcon } from "../../../core/components/StatusIcons";
import { gameTextToPlain } from "../../../core/utils/game-text";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { BuildPriority, CharacterDraft, DraftAction, EditorCatalog, EditorCone } from "../interfaces/character-editor.interface";
import type { PlayerCharacter } from "../interfaces/player-character.interface";
import {
  activationPlan,
  isEnhancedNode,
  isInitialNode,
  promotionChoices,
  reachableLevel,
  type RuleNode,
  type TraceChange,
  versionNodes,
} from "../utils/build-rules";
import { buildTraceTree } from "../utils/trace-tree";
import { CatalogImage } from "./CatalogImage";
import { ArrowIcon, LockIcon } from "./GameIcons";
import { LevelField } from "./LevelField";
import { SECONDARY_BUTTON } from "../../../core/utils/form-ui";
import { TraceTree, type TraceEdit } from "./TraceTree";

export const NO_DATA = "Sin datos todavía";
const ROW = "flex min-h-14 w-full items-center gap-3 border border-line bg-hull px-3 py-2.5 text-left";
export const ROW_BUTTON = `${ROW} transition-colors hover:border-brass aria-pressed:border-brass ${FOCUS_RING}`;
/** Alto fijo del lugar de los avisos: un aviso nunca mueve los controles que se están tocando (L11). */
export const NOTE_SLOT = "min-h-[5.5rem]";

interface Dispatching {
  draft: CharacterDraft;
  dispatch: (action: DraftAction) => void;
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm leading-normal text-mute">{children}</p>;
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm leading-normal text-ivory">{children}</p>;
}

/** El aviso de trazas recortadas: dura mientras falte recuperarlas (L11), no hasta el toque siguiente. */
export function TrimNote({ changed }: { changed: TraceChange[] }) {
  if (changed.length === 0) return null;
  const count = changed.length;
  return (
    <Note>
      {count === 1 ? "Una traza se apagó o bajó" : `${count} trazas se apagaron o bajaron`} con el cambio.
      Para recuperarlas, subí el nivel si hace falta y tocá &quot;Todas al máximo&quot; en Trazas.
    </Note>
  );
}

interface LevelPanelProps extends Dispatching {
  /** Solo el Trazacaminos: elegir masculino o femenino. */
  trailblazer: { characterId: number } | null;
  trimmed: TraceChange[];
}

const CAPS = [20, 30, 40, 50, 60, 70, 80];

/** Nivel (L12): - y +, número escribible, saltos a los topes y, en un nivel compartido, sin ascender o ascendido. */
export function LevelPanel({ draft, dispatch, trailblazer, trimmed }: LevelPanelProps) {
  const choices = promotionChoices(draft.level);
  return (
    <div className="flex flex-col gap-4">
      <LevelField label="Nivel" value={draft.level} min={1} max={80} onCommit={(level) => dispatch({ type: "level", level })} />

      {choices.length === 2 ? (
        <SegmentedControl
          label="Ascensión"
          value={String(draft.promotion)}
          options={[
            { value: String(choices[0]), text: "Sin ascender", name: `Sin ascender (ascensión ${choices[0]})` },
            { value: String(choices[1]), text: "Ascendido", name: `Ascendido (ascensión ${choices[1]})` },
          ]}
          onChange={(value) => dispatch({ type: "promotion", promotion: Number(value) })}
          className="grid grid-cols-2 [&>button]:min-h-12"
        />
      ) : (
        <Hint>Ascensión {draft.promotion}. Se ajusta sola con el nivel.</Hint>
      )}

      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-semibold text-soft" id="level-caps">
          Saltar a un tope de ascensión
        </p>
        <SegmentedControl
          label="Saltar a un tope de ascensión"
          value={String(draft.level)}
          options={CAPS.map((cap) => ({ value: String(cap), text: String(cap) }))}
          onChange={(value) => dispatch({ type: "level", level: Number(value) })}
          className="grid grid-cols-7 [&>button]:min-h-12"
        />
      </div>

      {trailblazer && (
        <SegmentedControl
          label="Trazacaminos"
          value={draft.variantId === trailblazer.characterId ? "male" : "female"}
          options={[
            { value: "male", text: "Masculino" },
            { value: "female", text: "Femenino" },
          ]}
          onChange={(value) => dispatch({ type: "variant", variantId: trailblazer.characterId + (value === "female" ? 1 : 0) })}
          className="grid grid-cols-2 [&>button]:min-h-12"
        />
      )}

      {/* Debajo de los controles y con alto fijo: bajar el nivel no hace saltar la pantalla (L11). */}
      <div className={NOTE_SLOT}>
        {trimmed.length > 0 ? <TrimNote changed={trimmed} /> : <Hint>Solo el personaje y su nivel son obligatorios. Lo demás se puede completar después.</Hint>}
      </div>
    </div>
  );
}

interface EidolonEditorProps extends Dispatching {
  catalog: EditorCatalog;
  gender: PlayerCharacter["gender"];
}

/** Eidolones: tocar uno lo activa con los anteriores; tocar el último activo lo baja. */
export function EidolonEditor({ draft, dispatch, catalog, gender }: EidolonEditorProps) {
  return (
    <div className="flex flex-col gap-4">
      <Hint>Tocá un Eidolón para activarlo con los anteriores. Tocá el último activo para bajarlo.</Hint>
      <ol className="flex flex-col gap-2.5">
        {Array.from({ length: 6 }, (_, index) => index + 1).map((rank) => {
          const active = draft.eidolon >= rank;
          const text = catalog.eidolons.find((e) => e.rank === rank);
          return (
            <li key={rank}>
              <button type="button" aria-pressed={active} onClick={() => dispatch({ type: "eidolon", rank })} className={ROW_BUTTON}>
                <span
                  aria-hidden="true"
                  className={`grid size-10 shrink-0 place-items-center border font-mono text-sm font-semibold ${
                    active ? "border-brass bg-brass text-void" : "border-line-strong text-mute"
                  }`}
                >
                  E{rank}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-tight font-semibold break-words">
                    <span className="sr-only">Eidolón {rank}: </span>
                    {text ? gameTextToPlain(text.name, { gender }) : `Eidolón ${rank}`}
                  </span>
                  <span className="text-xs text-soft">{active ? "Activo" : "Sin activar"}</span>
                </span>
                {active ? <OkIcon className="size-4 text-brass" /> : <LockIcon className="size-4 text-faint" />}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

interface ConeEditorProps extends Dispatching {
  /** El cono en pantalla, con su nombre e ícono. */
  cone: PlayerCharacter["lightCone"];
  cones: readonly EditorCone[];
  /** El primer cono S de sus builds, si está en el catálogo de su vía. */
  recommendedId: number | null;
  /** La prioridad (S, A o B) de ese cono en la build recomendada. */
  recommendedPriority: BuildPriority | null;
  /** Personaje nuevo sin build recomendada: arrancó sin cono y se dice (R37). */
  startedEmpty: boolean;
  pathLabel: string;
}

/** Cono de luz: solo los de su vía, nivel, ascensión, superposición y quitar. */
export function ConeEditor({ draft, dispatch, cone, cones, recommendedId, recommendedPriority, startedEmpty, pathLabel }: ConeEditorProps) {
  const [picking, setPicking] = useState(false);
  const recommended = cones.find((c) => c.id === recommendedId) ?? null;
  const recommendedText = recommended ? `${recommended.name}${recommendedPriority ? ` (prioridad ${recommendedPriority})` : ""}` : "";
  const choices = promotionChoices(draft.lightCone?.level ?? 80);

  if (picking) {
    return (
      <div className="flex flex-col gap-4">
        <button type="button" onClick={() => setPicking(false)} className={`-ml-2 inline-flex min-h-12 items-center gap-1 self-start px-2 text-sm font-semibold text-brass ${FOCUS_RING}`}>
          <ArrowIcon direction="back" />
          Volver al cono
        </button>
        <Hint>Conos de la vía {pathLabel}. Solo estos se pueden usar con este personaje.</Hint>
        {cones.length === 0 ? (
          <Note>No encontramos conos de esta vía en el catálogo ahora.</Note>
        ) : (
          <ul className="flex flex-col gap-2">
            {cones.map((c) => {
              const current = draft.lightCone?.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-pressed={current}
                    onClick={() => {
                      dispatch({ type: "cone-set", coneId: c.id });
                      setPicking(false);
                    }}
                    className={ROW_BUTTON}
                  >
                    <CatalogImage src={c.icon} size={48} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-tight font-semibold break-words">{c.name}</span>
                      <Stars count={c.rarity} size={12} className="text-gold" />
                    </span>
                    {c.id === recommendedId && (
                      <span className="border border-line-strong px-2 py-0.5 text-xs text-brass">Recomendado{recommendedPriority ? ` ${recommendedPriority}` : ""}</span>
                    )}
                    {current && <OkIcon className="size-4 text-brass" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  if (!draft.lightCone || !cone) {
    return (
      <div className="flex flex-col gap-4">
        <Note>
          {startedEmpty
            ? "Este personaje todavía no tiene build recomendada en AstralMeta, así que empieza sin cono de luz. Elegí uno o dejalo para después."
            : "Sin cono de luz. Podés dejarlo para después."}
        </Note>
        {recommended && (
          <button
            type="button"
            onClick={() => dispatch({ type: "cone-set", coneId: recommended.id })}
            className={SECONDARY_BUTTON}
          >
            Usar el recomendado: {recommendedText}
          </button>
        )}
        <button type="button" onClick={() => setPicking(true)} className={SECONDARY_BUTTON}>
          Elegir un cono
        </button>
      </div>
    );
  }

  const lc = draft.lightCone;
  return (
    <div className="flex flex-col gap-4">
      {cone.noData && (
        <Note>
          AstralMeta no tiene este cono de luz (id {cone.id}) en el catálogo de su vía. No se puede guardar así: elegí otro o quitalo.
        </Note>
      )}
      <button type="button" onClick={() => setPicking(true)} className={`${ROW_BUTTON} min-h-16`}>
        <CatalogImage src={cone.icon} size={56} />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-tight font-semibold break-words">{cone.name ?? NO_DATA}</span>
          {cone.rarity !== null && <Stars count={cone.rarity} size={13} className="text-gold" />}
        </span>
        <span className="inline-flex items-center gap-1 text-sm text-brass">
          Cambiar
          <ArrowIcon direction="right" className="size-4" />
        </span>
      </button>

      <LevelField label="Nivel del cono" value={lc.level} min={1} max={80} onCommit={(level) => dispatch({ type: "cone-level", level })} />
      {choices.length === 2 ? (
        <SegmentedControl
          label="Ascensión del cono"
          value={String(lc.promotion)}
          options={[
            { value: String(choices[0]), text: "Sin ascender", name: `Sin ascender (ascensión ${choices[0]})` },
            { value: String(choices[1]), text: "Ascendido", name: `Ascendido (ascensión ${choices[1]})` },
          ]}
          onChange={(value) => dispatch({ type: "cone-promotion", promotion: Number(value) })}
          className="grid grid-cols-2 [&>button]:min-h-12"
        />
      ) : (
        <Hint>Ascensión {lc.promotion}. Se ajusta sola con el nivel.</Hint>
      )}
      <div className="flex flex-col gap-1.5">
        <SegmentedControl
          label="Superposición"
          value={String(lc.superimposition)}
          options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), text: `S${n}`, name: `Superposición ${n}` }))}
          onChange={(value) => dispatch({ type: "cone-superimposition", value: Number(value) })}
          className="grid grid-cols-5 [&>button]:min-h-12"
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        {recommended && recommended.id !== lc.id && (
          <button
            type="button"
            onClick={() => {
              dispatch({ type: "cone-remove" });
              dispatch({ type: "cone-set", coneId: recommended.id });
            }}
            className={SECONDARY_BUTTON}
          >
            Restaurar recomendado: {recommendedText}
          </button>
        )}
        <button type="button" onClick={() => dispatch({ type: "cone-remove" })} className={SECONDARY_BUTTON}>
          Quitar cono
        </button>
      </div>
    </div>
  );
}

interface TraceEditorProps extends Dispatching {
  catalog: EditorCatalog;
  gender: PlayerCharacter["gender"];
  name: string;
  trimmed: TraceChange[];
}

/** Lo que pide una traza para desbloquearse, en texto. */
function requirementText(node: RuleNode & { levels: { level: number; promotion: number }[] }): string {
  const need = node.levels[0];
  const parts = [need?.promotion > 0 && `la ascensión ${need.promotion}`, need?.level > 0 && `el nivel ${need.level}`].filter(Boolean);
  return parts.length > 0 ? `pide ${parts.join(" y ")}` : "todavía no se alcanza";
}

/** Árbol de trazas editable: tocar un nodo lo enciende o lo apaga respetando requisitos y previas (L11). */
export function TraceEditor({ draft, dispatch, catalog, gender, name, trimmed }: TraceEditorProps) {
  const [note, setNote] = useState<string | null>(null);
  const enhanced = draft.enhancedId !== null;
  const nodes = versionNodes(catalog.traces, draft.characterId, enhanced);
  const hasEnhanced = catalog.traces.some((t) => isEnhancedNode(draft.characterId, t.id));
  const tree = buildTraceTree(nodes, draft.traces, draft.promotion, (trace) => {
    const node = nodes.find((n) => n.id === trace.id);
    return node ? reachableLevel(node, draft.level, draft.promotion) < 1 : false;
  });

  const edit: TraceEdit = {
    onToggle: (view) => {
      const node = nodes.find((n) => n.id === view.id);
      if (!node) return;
      if (view.state === "active") {
        if (isInitialNode(node)) {
          setNote("Esta traza no se apaga: lo que podés cambiar es su nivel.");
          return;
        }
        setNote(null);
        dispatch({ type: "trace-toggle", pointId: node.id });
        return;
      }
      const plan = activationPlan(nodes, draft.traces, node.id, draft.level, draft.promotion);
      if (!plan.ok) {
        const blocker = nodes.find((n) => n.id === plan.blockedBy);
        setNote(blocker ? `No se puede encender: ${blocker.id === node.id ? "esta traza" : "una de sus previas"} ${requirementText(blocker)}.` : "No se puede encender esta traza.");
        return;
      }
      setNote(plan.ids.length > 1 ? `Encendimos también ${plan.ids.length - 1} ${plan.ids.length === 2 ? "traza previa" : "trazas previas"} que necesita.` : null);
      dispatch({ type: "trace-toggle", pointId: node.id });
    },
    skillMax: (view) => {
      const node = nodes.find((n) => n.id === view.id);
      return node ? reachableLevel(node, draft.level, draft.promotion) : 1;
    },
    onSkillLevel: (view, level) => dispatch({ type: "trace-level", pointId: view.id, level }),
  };

  return (
    <div className="flex flex-col gap-4">
      {hasEnhanced && (
        <button
          type="button"
          aria-pressed={enhanced}
          onClick={() => {
            setNote(null);
            dispatch({ type: "enhanced", value: !enhanced });
          }}
          className={ROW_BUTTON}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Versión mejorada</span>
            <span className="text-xs text-soft">{enhanced ? "Activada" : "Desactivada"}. Al cambiarla, tus trazas pasan a las equivalentes.</span>
          </span>
          {enhanced ? <OkIcon className="size-4 text-brass" /> : <LockIcon className="size-4 text-faint" />}
        </button>
      )}

      {/* Un solo lugar y de alto fijo para los avisos: el árbol no se corre mientras se toca (L11). */}
      <div className={NOTE_SLOT}>
        {note ? (
          <Note>{note}</Note>
        ) : trimmed.length > 0 ? (
          <TrimNote changed={trimmed} />
        ) : (
          <Hint>Arrancan al máximo de tu nivel y ascensión. Si apagás una, se apagan también las que dependen de ella.</Hint>
        )}
      </div>

      <TraceTree tree={tree} gender={gender} characterName={name} edit={edit} />

      <button type="button" onClick={() => { setNote(null); dispatch({ type: "traces-max" }); }} className={SECONDARY_BUTTON}>
        Todas al máximo
      </button>
    </div>
  );
}

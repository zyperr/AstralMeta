"use client";

import { type ReactNode, useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from "react";
import { ModalDialog } from "../../../core/components/ModalDialog";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import { Stars } from "../../../core/components/Stars";
import { InfoIcon, WarnIcon } from "../../../core/components/StatusIcons";
import { GuardedLink, useLeaveGuard, useUnsavedChanges } from "../../../core/components/UnsavedChanges";
import { useMediaQuery } from "../../../core/hooks/useMediaQuery";
import { ELEMENTS, PATHS, type RelicSlot } from "../../../core/utils/game.meta";
import { SECONDARY_BUTTON } from "../../../core/utils/form-ui";
import type { LeaveCopies, LeaveCopy } from "../../../core/utils/leave-guard";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import { saveCharacterAction } from "../actions/save-character.action";
import type { CharacterDraft, DraftAction, DraftContext, EditorCatalog, EditorCone, EditorState, RelicCatalog } from "../interfaces/character-editor.interface";
import type { PlayerCharacter } from "../interfaces/player-character.interface";
import { checkBuild, isEnhancedNode, versionNodes } from "../utils/build-rules";
import { keepCopyNoteAfterSave } from "../utils/copy-ui";
import { copyRelicSet, draftBlockers, draftDefaultVariant, initialDraft, isDraftDirty, pendingTrim, type RelicSetCopyPlan, reduceDraft, toDraft, toDraftRelic, toPutBody } from "../utils/character-draft";
import { type EditorIssue, toIssues } from "../utils/editor-issues";
import { editorHeading, expectedVersion, pickRecommendedCone, recommendationNote, slotStatus, toEditorView } from "../utils/editor-view";
import { checkRelics, RELIC_SLOTS, recommendedRelics } from "../utils/relic-rules";
import { useRefreshWhileMounted } from "../hooks/useRefreshWhileMounted";
import { EDITOR_SLOT_TITLE, type EditorSlotId, editorSlotSummary, neighborEditorSlot, type SlotId } from "../utils/slots";
import { ArrowIcon, CopyIcon, PenIcon, PlusIcon } from "./GameIcons";
import { DESKTOP, LEFT, Portrait, RIGHT, SlotButton, SlotPanel, STRIP } from "./CharacterStage";
import { ConeEditor, EidolonEditor, LevelPanel, TraceEditor } from "./EditorPanels";
import { EnkaCredit } from "./EnkaCredit";
import { SaveBar, SaveButton, SaveFooter, type SaveStatus, SheetNotices } from "./SaveBar";
import { type CopySource, RelicEditor } from "./RelicEditor";
import { copyNotice, CopySetDialog, type SetSource } from "./RelicSetCopy";
import { SourceTag } from "./SourceTag";

/** El aviso al salir con cambios dice "guardar", no "publicar" como el del panel de administración. */
const SAVE_COPIES: LeaveCopies = {
  leave: {
    title: "¿Salir sin guardar?",
    description: "Tenés cambios sin guardar en este personaje. Si salís ahora, se pierden.",
    confirmLabel: "Salir sin guardar",
    cancelLabel: "Seguir editando",
  },
  busy: {
    title: "¿Salir mientras se guarda?",
    description: "Se está guardando. Si salís ahora, puede que se guarde o no.",
    confirmLabel: "Salir igual",
    cancelLabel: "Seguir editando",
  },
  lost: "Vas a perder los cambios sin guardar de este personaje.",
};

/** Recargar tras un `personaje_cambiado`: sin descripción, dice lo que se pierde (`SAVE_COPIES.lost`). */
const RELOAD_COPY: LeaveCopy = {
  title: "¿Recargar la página?",
  confirmLabel: "Recargar",
  cancelLabel: "Seguir editando",
};

/** `reset` vuelve a un borrador; `set-state` pone un estado entero (copiar el set y deshacerlo: un solo cambio). */
type Action = DraftAction | { type: "reset"; to: CharacterDraft } | { type: "set-state"; to: EditorState };

interface CharacterEditorProps {
  catalog: EditorCatalog;
  /** Solo los conos de la vía del personaje. */
  cones: EditorCone[];
  /** Piezas, sets y afijos de las reliquias (T10b). */
  relicCatalog: RelicCatalog;
  /** El personaje guardado, si ya lo tenía; si no, se agrega. */
  stored: PlayerCharacter | null;
  /** Otros personajes guardados: el sexo por defecto del Trazacaminos y las piezas para copiar (R41). */
  savedCharacters: PlayerCharacter[];
}

interface SavedRef {
  draft: CharacterDraft;
  stored: PlayerCharacter | null;
  /** Recién guardado y sin cambios desde entonces. */
  justSaved: boolean;
}

const EDITOR_STRIP: SlotId[] = STRIP;
const NETWORK_ERROR = "No pudimos guardar. No perdiste nada: probá de nuevo en unos minutos.";

/**
 * Editor de un personaje (T10a y T10b, R27-R29, R35, R37-R41): el personaje al centro y sus ranuras alrededor.
 * Tocar una abre su panel sin salir del editor. El borrador vive acá, aparte de las props: un refresco del
 * servidor no lo pisa. Uno nuevo arranca con la build recomendada (cono, sets y stats principales).
 */
export function CharacterEditor({ catalog, cones, relicCatalog, stored, savedCharacters }: CharacterEditorProps) {
  const { character } = catalog;
  const characterId = character.id;
  const hasEnhanced = useMemo(() => catalog.traces.some((t) => isEnhancedNode(characterId, t.id)), [catalog.traces, characterId]);
  const ctx = useMemo<DraftContext>(
    () => ({ characterId, nodes: catalog.traces, relicCatalog, recommended: catalog.recommendedRelics }),
    [characterId, catalog.traces, relicCatalog, catalog.recommendedRelics],
  );
  // El mejor cono recomendado (S, A o B) entre los de su vía (L50).
  const recommendedCone = useMemo(() => pickRecommendedCone(catalog.recommendedCones, cones), [catalog.recommendedCones, cones]);
  const recommendedId = recommendedCone?.id ?? null;
  // Con qué arranca uno nuevo (L37, L48): se calcula una vez, para el borrador y para decir qué se usó.
  const [startRelics] = useState(() => (stored ? [] : recommendedRelics(relicCatalog, catalog.recommendedRelics)));

  const reducer = useCallback(
    (state: EditorState, action: Action): EditorState =>
      action.type === "reset" ? { draft: action.to, trimmed: [] } : action.type === "set-state" ? action.to : reduceDraft(state, action, ctx),
    [ctx],
  );
  const [state, dispatch] = useReducer(reducer, undefined, (): EditorState => ({
    draft: stored
      ? toDraft(stored)
      : initialDraft({
          ...ctx,
          variantId: character.isTrailblazer ? draftDefaultVariant(characterId, savedCharacters) : characterId,
          enhanced: hasEnhanced,
          coneId: recommendedId,
          relics: startRelics,
        }),
    trimmed: [],
  }));
  const { draft } = state;
  const [saved, setSaved] = useState<SavedRef>(() => ({ draft: state.draft, stored, justSaved: false }));

  const [open, setOpen] = useState<EditorSlotId | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [changedElsewhere, setChangedElsewhere] = useState(false);
  const { confirmLeave, allowUnload } = useLeaveGuard();
  // Tras guardar, la lista y la vista de solo lectura no pueden mostrar lo de antes al volver (JD-A-001).
  const { refresh } = useRefreshWhileMounted();
  // Copiar el set de otro personaje (S5): el diálogo, su aviso y el estado anterior para deshacer.
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyKey, setCopyKey] = useState(0);
  // Cuenta las copias y deshacer del set: las notas de pieza de antes de ellas ya no valen (T14).
  const [copyEpoch, setCopyEpoch] = useState(0);
  const [copyNote, setCopyNote] = useState<{ text: string; undo: EditorState } | null>(null);
  const copyButtonRef = useRef<HTMLButtonElement>(null);
  const [serverIssues, setServerIssues] = useState<EditorIssue[]>([]);
  const [folded, setFolded] = useState(false);
  const focusRequest = useRef<"issues" | "saved" | "error" | null>(null);
  const [, rerender] = useReducer((count: number) => count + 1, 0);

  const desktop = useMediaQuery(DESKTOP);
  const slotRefs = useRef<Partial<Record<EditorSlotId, HTMLButtonElement | null>>>({});
  const restoreRef = useRef<HTMLElement | null>(null);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const issuesRef = useRef<HTMLDivElement>(null);
  const savedRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const titleId = useId();

  const view = useMemo(
    () => toEditorView({ draft, catalog, cones, relicCatalog, stored: saved.stored }),
    [draft, catalog, cones, relicCatalog, saved.stored],
  );
  // Piezas de otros personajes guardados para copiar (R41): se copian al borrador, nunca se comparten.
  const copySources = useMemo(() => {
    const bySlot = new Map<RelicSlot, CopySource[]>();
    for (const other of savedCharacters) {
      if (other.id === characterId) continue;
      for (const relic of other.relics) {
        const list = bySlot.get(relic.slot) ?? [];
        list.push({ characterId: other.id, name: other.name ?? `Personaje ${other.id}`, icon: other.icon, relic, draft: toDraftRelic(relic) });
        bySlot.set(relic.slot, list);
      }
    }
    return bySlot;
  }, [savedCharacters, characterId]);
  const setSources = useMemo<SetSource[]>(
    () =>
      savedCharacters
        .filter((other) => other.id !== characterId && other.relics.length > 0)
        .map((other) => ({ characterId: other.id, name: other.name ?? `Personaje ${other.id}`, icon: other.icon, relics: other.relics })),
    [savedCharacters, characterId],
  );
  const nodes = useMemo(() => versionNodes(catalog.traces, characterId, draft.enhancedId !== null), [catalog.traces, characterId, draft.enhancedId]);

  const localProblems = checkBuild({
    characterId,
    variantId: draft.variantId,
    isTrailblazer: character.isTrailblazer,
    level: draft.level,
    promotion: draft.promotion,
    eidolon: draft.eidolon,
    enhancedId: draft.enhancedId,
    traces: draft.traces,
    cone: draft.lightCone,
    nodes: catalog.traces,
    coneIds: new Set(cones.map((c) => c.id)),
  });
  const relicProblems = checkRelics(relicCatalog, draft.relics);
  const blockers = draftBlockers(draft, relicCatalog);
  // Lo que se puede comprobar acá frena el guardado; lo que dijo el servidor se muestra, pero guardar reintenta.
  const blocking = toIssues([...blockers, ...localProblems, ...relicProblems]);
  const issues = toIssues([...blockers, ...localProblems, ...relicProblems, ...serverIssues]);
  // El borrador de ahora, para comparar al terminar un guardado que salió con el de antes (T14).
  const latestDraft = useRef(draft);
  useEffect(() => {
    latestDraft.current = draft;
  });
  const dirty = isDraftDirty(draft, saved.draft);
  const trimmed = pendingTrim(state, nodes);

  const retry = saveError !== null || serverIssues.length > 0;
  const status: SaveStatus = dirty ? "dirty" : saved.justSaved ? "saved" : saved.stored ? "clean" : "new";
  const becomesManual = saved.stored?.source === "enka";

  const discard = useCallback(() => dispatch({ type: "reset", to: saved.draft }), [saved.draft]);
  useUnsavedChanges(dirty, discard, saving, SAVE_COPIES);

  // Un cambio invalida lo que el servidor dijo de la versión anterior y el "guardado".
  const edit = useCallback((action: DraftAction) => {
    setServerIssues([]);
    setSaveError(null);
    setSaved((current) => (current.justSaved ? { ...current, justSaved: false } : current));
    // Editar algo más vuelve lo anterior irreversible con "Deshacer": se quita.
    setCopyNote(null);
    dispatch(action);
  }, []);

  // Copiar el set de otro personaje: un solo cambio del borrador, que "Deshacer" revierte entero. Nada se guarda.
  const applyCopy = (source: SetSource, plan: RelicSetCopyPlan) => {
    const { state: next } = copyRelicSet(state, source.relics.map(toDraftRelic), relicCatalog);
    setServerIssues([]);
    setSaveError(null);
    setSaved((current) => (current.justSaved ? { ...current, justSaved: false } : current));
    dispatch({ type: "set-state", to: next });
    setCopyEpoch((n) => n + 1);
    setCopyNote({ text: copyNotice(source.name, plan), undo: state });
  };
  const undoCopy = () => {
    if (!copyNote) return;
    setServerIssues([]);
    setSaveError(null);
    dispatch({ type: "set-state", to: copyNote.undo });
    setCopyEpoch((n) => n + 1);
    setCopyNote(null);
    copyButtonRef.current?.focus();
  };

  // El foco vuelve a la ranura que quedó abierta (con las flechas puede ser otra que la que se tocó).
  useEffect(() => {
    if (open) restoreRef.current = slotRefs.current[open] ?? null;
  }, [open]);
  useEffect(() => {
    if (open && desktop) panelHeadingRef.current?.focus();
  }, [open, desktop]);

  // El foco pasa al aviso recién mostrado (guardado, error o problemas), cuando ya está en pantalla.
  useEffect(() => {
    const kind = focusRequest.current;
    if (!kind) return;
    focusRequest.current = null;
    ({ issues: issuesRef, saved: savedRef, error: errorRef })[kind].current?.focus({ preventScroll: true });
  });
  const requestFocus = (kind: "issues" | "saved" | "error") => {
    focusRequest.current = kind;
    rerender();
  };

  const close = () => {
    const slot = open;
    setOpen(null);
    if (slot && desktop) slotRefs.current[slot]?.focus();
  };

  async function send() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setSaveError(null);
    setSessionExpired(false);
    setChangedElsewhere(false);
    const sent = draft;
    let result: Awaited<ReturnType<typeof saveCharacterAction>>;
    try {
      // La versión que se leyó (o la del último guardado): si cambió en otra pestaña, el servidor no la pisa.
      result = await saveCharacterAction(characterId, { ...toPutBody(sent), ...expectedVersion(saved.stored) });
    } catch {
      result = { ok: false, error: NETWORK_ERROR, codigo: "no_disponible" };
    }
    inFlight.current = false;
    setSaving(false);
    if (result.ok) {
      setSaved({ draft: sent, stored: result.data, justSaved: true });
      setServerIssues([]);
      // El aviso de la copia dice que todavía no se guardó nada: ya no vale... salvo que el borrador haya cambiado
      // mientras se guardaba (una copia hecha en el medio): eso todavía no está guardado y "Deshacer" sigue vigente.
      if (!keepCopyNoteAfterSave(sent, latestDraft.current)) setCopyNote(null);
      requestFocus("saved");
      // Desde el cliente y solo si sigue en el editor: un refresh de la Server Action mientras se navega corta
      // el stream y muestra error.tsx. Invalida también lo que el navegador guardó para "atrás".
      refresh();
      return;
    }
    setSaveError(result.error);
    setSessionExpired(result.codigo === "sesion_vencida");
    setChangedElsewhere(result.codigo === "personaje_cambiado");
    setServerIssues(toIssues(result.errors ?? []));
    setFolded(false);
    requestFocus(result.errors?.length ? "issues" : "error");
  }

  function onSave() {
    if (blocking.length > 0) {
      setFolded(false);
      requestFocus("issues");
      return;
    }
    void send();
  }

  const goto = (issue: EditorIssue) => {
    setFolded(true);
    setOpen(issue.slot);
  };

  /** Desde la hoja del móvil: la cierra y lleva el foco a la lista completa, en la barra. */
  const showIssues = () => {
    setOpen(null);
    setFolded(false);
    requestFocus("issues");
  };

  const shownError = serverIssues.length > 0 ? null : saveError;
  // Recargar trae la versión nueva; si hay cambios, antes pide confirmar (lo editado no se va sin avisar).
  const reload = changedElsewhere && shownError
    ? () =>
        confirmLeave(
          () => {
            allowUnload();
            window.location.reload();
          },
          { copy: RELOAD_COPY },
        )
    : null;
  const loginHref = sessionExpired ? `/ingresar?next=${ROUTES.misPersonajeEditar(characterId)}` : null;
  const savedHref = saved.justSaved ? `${ROUTES.misPersonajes}#personaje-${characterId}` : null;

  const status_of = (slot: EditorSlotId) => slotStatus(slot, draft, saved.draft, issues);
  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];
  const heading = editorHeading(saved.stored, { coneId: recommendedId, relics: startRelics.length });
  const { startedEmpty } = heading;
  const startNote = heading.isNew
    ? recommendationNote({
        cone: recommendedCone ? { name: cones.find((c) => c.id === recommendedCone.id)?.name ?? "", priority: recommendedCone.priority } : null,
        recommended: catalog.recommendedRelics,
        filled: startRelics.map((r) => r.slot),
      })
    : null;

  const slot = (id: SlotId) => (
    <SlotButton
      key={id}
      id={id}
      character={view}
      selected={open === id}
      status={status_of(id)}
      summary={editorSlotSummary(view, id)}
      buttonRef={(el) => {
        slotRefs.current[id] = el;
      }}
      onOpen={() => setOpen(id)}
    />
  );

  const saveButton = (
    <SaveButton status={status} saving={saving} retry={retry} issues={issues} onSave={onSave} />
  );

  let body: ReactNode = null;
  if (open === "level") {
    body = <LevelPanel draft={draft} dispatch={edit} trailblazer={character.isTrailblazer ? { characterId } : null} trimmed={trimmed} />;
  } else if (open === "cone") {
    body = (
      <ConeEditor
        draft={draft}
        dispatch={edit}
        cone={view.lightCone}
        cones={cones}
        recommendedId={recommendedId}
        recommendedPriority={recommendedCone?.priority ?? null}
        startedEmpty={startedEmpty}
        pathLabel={path.label}
      />
    );
  } else if (open === "traces") {
    body = <TraceEditor draft={draft} dispatch={edit} catalog={catalog} gender={view.gender} name={character.name} trimmed={trimmed} />;
  } else if (open === "eidolons") {
    body = <EidolonEditor draft={draft} dispatch={edit} catalog={catalog} gender={view.gender} />;
  } else if (open && RELIC_SLOTS.includes(open)) {
    const relicSlot = open as RelicSlot;
    body = (
      <RelicEditor
        key={relicSlot}
        slot={relicSlot}
        relic={draft.relics.find((r) => r.slot === relicSlot)}
        view={view.relics.find((r) => r.slot === relicSlot)}
        catalog={relicCatalog}
        recommended={catalog.recommendedRelics}
        trim={state.relicTrims?.[relicSlot]}
        sources={copySources.get(relicSlot) ?? []}
        dispatch={edit}
        copyEpoch={copyEpoch}
      />
    );
  }

  const panel = open && (
    <SlotPanel
      title={EDITOR_SLOT_TITLE[open]}
      titleId={titleId}
      headingRef={panelHeadingRef}
      onClose={close}
      nav={
        desktop
          ? null
          : {
              prev: EDITOR_SLOT_TITLE[neighborEditorSlot(open, -1)],
              next: EDITOR_SLOT_TITLE[neighborEditorSlot(open, 1)],
              go: (delta) => setOpen(neighborEditorSlot(open, delta)),
            }
      }
      // La hoja del móvil es modal y tapa la barra: el botón de guardar queda a mano también acá.
      footer={
        desktop ? null : (
          <SaveFooter>
            <SheetNotices
              slot={open}
              issues={issues}
              error={shownError}
              loginHref={loginHref}
              onReload={reload}
              savedHref={status === "saved" ? savedHref : null}
              onShowIssues={showIssues}
            />
            {saveButton}
          </SaveFooter>
        )
      }
    >
      {body}
    </SlotPanel>
  );

  return (
    <div className="relative isolate flex flex-1 flex-col overflow-clip">
      <SkyOrbits />
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-3 pb-[calc(var(--save-bar-h,7rem)+1.5rem)] md:pt-8">
        <div className="flex items-center justify-between gap-3">
          <GuardedLink
            href={ROUTES.misPersonajes}
            className={`-ml-2 inline-flex min-h-12 items-center gap-1 px-2 text-sm font-semibold text-brass ${FOCUS_RING}`}
          >
            <ArrowIcon direction="back" />
            Mis personajes
          </GuardedLink>
          {saved.stored && <SourceTag source={saved.stored.source} updatedAt={saved.stored.updatedAt} />}
        </div>

        <div className="mt-2 grid gap-x-10 md:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <div className="mx-auto w-full max-w-[40rem] min-w-0">
            <header className={`${PAGE_HEADER_CLASS} !flex-nowrap !items-start !gap-3 !pb-4`}>
              <div className="flex min-w-0 flex-col gap-2">
                <p className="text-xs font-semibold tracking-wide text-brass uppercase">{heading.eyebrow}</p>
                <h1 className="font-display text-[clamp(1.6rem,7vw,2.2rem)] leading-[1.1] font-bold tracking-[-0.02em] break-words">
                  {character.name}
                </h1>
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-soft">
                  <span className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2.5 rotate-45" style={{ background: element.color }} />
                    {element.label}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <PathGlyph path={character.path} className="size-4" />
                    {path.label}
                  </span>
                  <Stars count={character.rarity} size={14} className="text-gold" />
                </p>
              </div>
              <LevelButton
                level={draft.level}
                promotion={draft.promotion}
                label={`${EDITOR_SLOT_TITLE.level}: ${editorSlotSummary(view, "level")}`}
                selected={open === "level"}
                status={status_of("level")}
                buttonRef={(el) => {
                  slotRefs.current.level = el;
                }}
                onOpen={() => setOpen("level")}
              />
            </header>

            {becomesManual && (
              <p className="mt-5 flex items-start gap-2.5 border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm leading-normal text-ivory">
                <InfoIcon className="mt-0.5 size-4 shrink-0 text-brass" />
                <span>
                  Este personaje viene de Enka. Al guardarlo pasa a ser <b className="font-semibold">a mano</b>, pero la próxima sincronización lo vuelve a reemplazar con lo de Enka si sigue en tu vitrina.
                </span>
              </p>
            )}

            <div className="mt-6 grid grid-cols-[72px_minmax(0,1fr)_72px] items-stretch gap-2.5 md:grid-cols-[88px_minmax(0,1fr)_88px] md:gap-4">
              <div className="flex flex-col justify-between gap-2.5">{LEFT.map(slot)}</div>
              <Portrait character={view} title={character.name} elementColor={element.color} />
              <div className="flex flex-col justify-between gap-2.5">{RIGHT.map(slot)}</div>
            </div>
            <div className="mt-3.5 grid grid-cols-3 gap-2.5 md:mx-auto md:max-w-[22rem] md:gap-4">{EDITOR_STRIP.map(slot)}</div>

            <div className="mt-5 flex flex-col gap-3">
              <button
                ref={copyButtonRef}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={copyOpen}
                aria-disabled={setSources.length === 0 || undefined}
                aria-describedby={setSources.length === 0 ? `${titleId}-copy-none` : undefined}
                onClick={() => {
                  if (setSources.length === 0) return;
                  setCopyKey((n) => n + 1);
                  setCopyOpen(true);
                }}
                className={`${SECONDARY_BUTTON} aria-disabled:cursor-default aria-disabled:border-line aria-disabled:text-faint aria-disabled:hover:border-line aria-disabled:hover:text-faint`}
              >
                <CopyIcon className="size-4" />
                Copiar el set de otro personaje
              </button>
              {setSources.length === 0 && (
                <p id={`${titleId}-copy-none`} className="text-sm leading-normal text-mute">
                  Ninguno de tus otros personajes guardados tiene reliquias para copiar.
                </p>
              )}
              {/* Debajo del botón y siempre montado: el aviso no mueve lo que se toca y se anuncia solo. */}
              <div role="status">
                {copyNote && (
                  <p className="flex flex-col items-start gap-1 border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm leading-normal text-ivory">
                    <span className="flex items-start gap-2.5">
                      <InfoIcon className="mt-0.5 size-4 shrink-0 text-brass" />
                      <span>{copyNote.text}</span>
                    </span>
                    <button
                      type="button"
                      onClick={undoCopy}
                      className={`inline-flex min-h-12 items-center font-semibold text-brass underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`}
                    >
                      Deshacer la copia
                    </button>
                  </p>
                )}
              </div>
              {startedEmpty && (
                <p className="flex items-start gap-2.5 border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm leading-normal text-ivory">
                  <InfoIcon className="mt-0.5 size-4 shrink-0 text-brass" />
                  Este personaje todavía no tiene build recomendada en AstralMeta, así que empieza sin cono de luz ni reliquias.
                </p>
              )}
              {startNote && (
                <p className="flex items-start gap-2.5 border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm leading-normal text-ivory">
                  <InfoIcon className="mt-0.5 size-4 shrink-0 text-brass" />
                  <span>{startNote}</span>
                </p>
              )}
              <p className="text-sm leading-normal text-mute">{heading.intro}</p>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-soft" aria-label="Significado de las marcas">
                <li className="flex items-center gap-1.5">
                  <PenIcon className="size-3.5 text-brass" />
                  Editada
                </li>
                <li className="flex items-center gap-1.5">
                  <PlusIcon className="size-3.5 text-mute" />
                  Vacía
                </li>
                <li className="flex items-center gap-1.5">
                  <WarnIcon className="size-3.5 text-error" />
                  Corregir
                </li>
              </ul>
              <EnkaCredit />
            </div>
          </div>

          {/* Escritorio: panel al costado, siempre en su lugar para que nada se corra. */}
          <aside
            aria-label="Editor de la ranura"
            onKeyDown={(event) => {
              if (event.key === "Escape" && open) {
                event.preventDefault();
                close();
              }
            }}
            className="sticky top-4 hidden max-h-[calc(100dvh-2rem-var(--save-bar-h,0px))] min-h-[24rem] self-start border border-line-strong bg-hull md:flex md:flex-col"
          >
            {desktop && panel ? (
              panel
            ) : (
              <p className="p-5 text-sm leading-normal text-mute">
                Elegí una ranura para corregirla: el nivel, el cono de luz, las reliquias, las trazas o los Eidolones.
              </p>
            )}
          </aside>
        </div>
      </main>

      <SaveBar
        status={status}
        saving={saving}
        error={shownError}
        retry={retry}
        loginHref={loginHref}
        onReload={reload}
        issues={issues}
        blocked={blockers.length > 0}
        folded={folded}
        savedHref={savedHref}
        onSave={onSave}
        onGoto={goto}
        onFold={setFolded}
        issuesRef={issuesRef}
        savedRef={savedRef}
        errorRef={errorRef}
      />

      <CopySetDialog
        key={copyKey}
        open={copyOpen}
        sources={setSources}
        draft={draft}
        catalog={relicCatalog}
        restoreFocusRef={copyButtonRef}
        onApply={applyCopy}
        onClose={() => setCopyOpen(false)}
      />

      <ModalDialog open={!desktop && open !== null} variant="sheet" labelledBy={titleId} restoreFocusRef={restoreRef} onClose={close}>
        {!desktop && panel}
      </ModalDialog>
    </div>
  );
}

function LevelButton({
  level,
  promotion,
  label,
  selected,
  status,
  buttonRef,
  onOpen,
}: {
  level: number;
  promotion: number;
  label: string;
  selected: boolean;
  status: ReturnType<typeof slotStatus>;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onOpen: () => void;
}) {
  const statusText = status === "bad" ? "Corregir" : status === "edited" ? "Editada" : null;
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={selected}
      aria-label={`${label}${statusText ? `. ${statusText}` : ""}`}
      onClick={onOpen}
      className={`flex min-h-12 shrink-0 items-center gap-2 border px-3 font-mono text-sm font-semibold text-brass transition-colors hover:border-brass ${
        selected ? "border-brass bg-hull-2" : status === "bad" ? "border-error" : "border-line-strong"
      } ${FOCUS_RING}`}
    >
      Nv {level}
      <span className="text-xs font-medium text-soft">Asc. {promotion}</span>
      {status === "bad" ? <WarnIcon className="size-4 text-error" /> : <PenIcon className="size-4" />}
    </button>
  );
}

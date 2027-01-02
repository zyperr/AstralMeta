import { useId, useMemo, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { ModalDialog } from "../../../core/components/ModalDialog";
import type { PathId } from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { BuildDraft, CatalogItem } from "../interfaces/build-draft.interface";
import type { BuildKind, BuildPriority } from "../interfaces/publish.interface";
import { MAX_BUILD_ITEMS, searchCatalog } from "../utils/build-draft";
import {
  countMarks,
  markOf,
  overflow,
  roomLeft,
  setAllMarks,
  setMarkPriority,
  toggleMark,
  uniformPriority,
  unmarkAll,
  type Marks,
} from "../utils/build-marks";
import { BUILD_PRIORITIES } from "../utils/publish-request";
import { BuildItemIcon } from "./BuildItemIcon";
import { IconButton } from "./IconButton";
import { PANEL_PRIMARY_BUTTON, PANEL_BUTTON } from "./panel-ui";
import { TierSegmented } from "./TierSegmented";

const PRIORITY_OPTIONS = BUILD_PRIORITIES.map((priority) => ({
  value: priority,
  text: priority,
  name: `Prioridad ${priority}`,
}));

const NO_ADDED: ReadonlySet<number> = new Set();

const plural = (total: number, one: string, many: string) => (total === 1 ? one : many);

const CHECK = "M3 9.5l4 4 8-9";

function CheckIcon({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 18 18" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={CHECK} />
    </svg>
  );
}

export interface BuildPickerProps {
  open: boolean;
  onClose: () => void;
  /** El botón que abrió el modal: recupera el foco al cerrar, aunque cambie su texto. */
  restoreFocusRef: RefObject<HTMLElement | null>;
  kind: BuildKind;
  title: string;
  /** Lo que se busca, en plural: "conos de luz". */
  noun: string;
  items: readonly CatalogItem[];
  draft: BuildDraft;
  marks: Marks;
  /** Prioridad con la que entra lo próximo que se marque. */
  defaultPriority: BuildPriority;
  /** Vía del personaje, solo para los conos. */
  path?: { id: PathId; label: string };
  onMarks: (next: Marks) => void;
  onDefaultPriority: (priority: BuildPriority) => void;
  onAdd: () => void;
}

/** Modal de agregar: el catálogo para marcar y, al lado, lo marcado para repartir en S/A/B. */
export function BuildPicker({ open, onClose, restoreFocusRef, ...body }: BuildPickerProps) {
  const id = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      variant="wide"
      labelledBy={`${id}-titulo`}
      initialFocusRef={searchRef}
      restoreFocusRef={restoreFocusRef}
    >
      {/* El contenido solo existe con el modal abierto: al cerrar se pierde la búsqueda, no lo marcado. */}
      {open && <PickerBody id={id} searchRef={searchRef} onClose={onClose} {...body} />}
    </ModalDialog>
  );
}

interface PickerBodyProps extends Omit<BuildPickerProps, "open" | "restoreFocusRef"> {
  id: string;
  searchRef: RefObject<HTMLInputElement | null>;
}

function PickerBody({
  id,
  searchRef,
  onClose,
  kind,
  title,
  noun,
  items,
  draft,
  marks,
  defaultPriority,
  path,
  onMarks,
  onDefaultPriority,
  onAdd,
}: PickerBodyProps) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"path" | "all">("path");
  const [tab, setTab] = useState<"cat" | "tray">("cat");
  const [live, setLive] = useState({
    text: `Se abrió el buscador de ${noun}. Escape lo cierra y lo que marques se conserva.`,
    count: 0,
  });
  const trayRef = useRef<HTMLUListElement>(null);
  const say = (text: string) => setLive((current) => ({ text, count: current.count + 1 }));

  const mine = marks[kind];
  const pathId = path && scope === "path" ? path.id : null;
  const visible = useMemo(() => searchCatalog(items, query, pathId, NO_ADDED), [items, query, pathId]);
  const inBuild = useMemo(() => new Map(draft.items[kind].map((item) => [item.id, item])), [draft, kind]);
  const byId = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const room = roomLeft(draft, marks);
  const excess = overflow(draft, marks);
  const used = MAX_BUILD_ITEMS - room + excess;
  const pending = countMarks(marks);
  const shown = new Set(visible.map((item) => item.id));
  const hiddenMarks = mine.filter((mark) => !shown.has(mark.id)).length;
  const alreadyIn = visible.filter((item) => inBuild.has(item.id)).length;
  const everyone = uniformPriority(mine);
  const nameOf = (markId: number) => byId.get(markId)?.name ?? "";

  const limitText =
    excess > 0
      ? `Te pasaste por ${excess} del tope de ${MAX_BUILD_ITEMS}. Desmarcá ${excess} o quitá recomendaciones de la build.`
      : pending > 0
      ? `Ya marcaste los ${MAX_BUILD_ITEMS - (used - pending)} lugares que quedan (tope de ${MAX_BUILD_ITEMS} entre conos, sets y ornamentos). Desmarcá alguno o quitá una recomendación de la build.`
      : `La build admite como máximo ${MAX_BUILD_ITEMS} recomendaciones entre conos, sets y ornamentos. Quitá una de la build para agregar otra.`;

  const toggle = (item: CatalogItem) => {
    const next = toggleMark(marks, draft, kind, item.id, defaultPriority);
    if (next === marks) {
      say(limitText);
      return;
    }
    onMarks(next);
    const total = next[kind].length;
    say(
      markOf(next, kind, item.id)
        ? `Marcaste ${item.name} con prioridad ${defaultPriority}. ${total} ${plural(total, "marcado", "marcados")}, ${roomLeft(draft, next) === 1 ? "queda 1 lugar" : `quedan ${roomLeft(draft, next)} lugares`}.`
        : `Desmarcaste ${item.name}. ${total} ${plural(total, "marcado", "marcados")}.`,
    );
  };

  const setAll = (priority: BuildPriority) => {
    onDefaultPriority(priority);
    onMarks(setAllMarks(marks, kind, priority));
    say(
      mine.length > 0
        ? `${mine.length} ${plural(mine.length, "marcado", "marcados")} en prioridad ${priority}.`
        : `Lo que marques entra con prioridad ${priority}.`,
    );
  };

  const unmark = (markId: number) => {
    const index = mine.findIndex((mark) => mark.id === markId);
    const neighbor = mine[index + 1] ?? mine[index - 1];
    flushSync(() => {
      onMarks(toggleMark(marks, draft, kind, markId, defaultPriority));
      if (!neighbor) setTab("cat");
    });
    const target = neighbor
      ? trayRef.current?.querySelector<HTMLElement>(`[data-unmark="${neighbor.id}"] button`)
      : searchRef.current;
    target?.focus();
    say(`Desmarcaste ${nameOf(markId)}. ${mine.length - 1} ${plural(mine.length - 1, "marcado", "marcados")}.`);
  };

  const clearAll = () => {
    flushSync(() => {
      onMarks(unmarkAll(marks, kind));
      setTab("cat");
    });
    searchRef.current?.focus();
    say("Desmarcaste todo.");
  };

  const add = () => {
    if (mine.length === 0) {
      say("No marcaste nada para agregar.");
      return;
    }
    // Se dice acá: el aviso de la barra queda tapado por el modal.
    if (excess > 0) {
      say(limitText);
      return;
    }
    onAdd();
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    const count = searchCatalog(items, value, pathId, NO_ADDED).length;
    say(count === 0 ? "Sin resultados." : count === 1 ? "1 resultado." : `${count} resultados.`);
  };

  const addLabel = (short: boolean) =>
    mine.length === 0 ? "Agregar" : short ? `Agregar ${mine.length}` : `Agregar ${mine.length} a la build`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-none items-start justify-between gap-3 px-4 pt-4 pb-2 max-[700px]:px-3 max-[700px]:pt-3">
        <div className="min-w-0">
          <h2
            id={`${id}-titulo`}
            className="mb-1.5 font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em] max-[700px]:text-xl"
          >
            Agregar · {title}
          </h2>
          {/* Alto fijo: que el cupo cambie no debe mover nada del modal. */}
          <p
            className={`flex min-h-11 items-center gap-2 text-sm ${
              room === 0
                ? "border-l-2 border-(--admin-error) bg-hull-2 px-3 py-2 text-ivory"
                : "text-mute"
            }`}
          >
            {room === 0 ? (
              <span>
                <b>
                  {excess > 0 ? `Te pasaste por ${excess}` : "Sin lugares"}: {used} de {MAX_BUILD_ITEMS}.
                </b>{" "}
                {excess > 0 ? `Desmarcá ${excess} para poder agregar.` : "Desmarcá algo o quitá una recomendación de la build."}
              </span>
            ) : (
              <span>
                <b className="font-mono font-medium text-ivory tabular-nums">
                  {used} de {MAX_BUILD_ITEMS}
                </b>
                {pending > 0 ? " con lo que marcaste" : ""} · {room === 1 ? "queda 1 lugar" : `quedan ${room} lugares`}
              </span>
            )}
          </p>
        </div>
        <IconButton
          icon="close"
          label={`Cerrar el buscador de ${noun} (lo marcado se conserva)`}
          onClick={onClose}
        />
      </header>

      <TierSegmented
        label="Qué ver"
        value={tab}
        options={[
          { value: "cat", text: "Catálogo" },
          { value: "tray", text: `Marcados ${mine.length}` },
        ]}
        onChange={setTab}
        className="mx-3 mb-2 flex flex-none min-[701px]:hidden [&>button]:flex-1"
      />

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_340px] grid-rows-[minmax(0,1fr)] gap-4 px-4 pb-4 max-[700px]:flex max-[700px]:flex-col max-[700px]:gap-2 max-[700px]:px-3 max-[700px]:pb-2">
        <div className={`flex min-h-0 min-w-0 flex-col gap-2.5 ${tab === "tray" ? "max-[700px]:hidden" : ""}`}>
          <div className="flex flex-wrap items-end gap-x-5 gap-y-3 max-[700px]:gap-2">
            <div className="min-w-0 flex-[1_1_240px]">
              <label htmlFor={`${id}-buscar`} className="mb-1.5 block text-sm text-mute max-[700px]:sr-only">
                Buscar {noun} (sin tildes)
              </label>
              <input
                ref={searchRef}
                id={`${id}-buscar`}
                type="search"
                value={query}
                onChange={(event) => changeQuery(event.target.value)}
                placeholder={`Buscar ${noun}…`}
                autoComplete="off"
                className={`h-11 w-full min-w-0 rounded-xs border border-line-strong bg-hull px-3 text-ivory placeholder:text-faint hover:border-brass ${FOCUS_RING}`}
              />
            </div>
            {path && (
              <div>
                <p className="mb-1.5 text-sm text-mute max-[700px]:sr-only">Vía</p>
                <TierSegmented
                  label="Vía"
                  value={scope}
                  options={[
                    { value: "path", text: path.label },
                    { value: "all", text: "Todas" },
                  ]}
                  onChange={(value) => {
                    setScope(value);
                    say(`${searchCatalog(items, query, value === "path" ? path.id : null, NO_ADDED).length} resultados.`);
                  }}
                  className="inline-flex"
                />
              </div>
            )}
          </div>
          <p className="min-h-[42px] text-sm text-mute max-[700px]:min-h-10">
            Mostrando {visible.length} de {items.length} {noun}
            {path && scope === "path" ? ` · vía ${path.label}` : ""}
            {alreadyIn > 0 ? ` · ${alreadyIn} ya ${plural(alreadyIn, "está", "están")} en la build` : ""}
            {hiddenMarks > 0 ? (
              <>
                {" · "}
                <b className="font-semibold text-ivory">
                  {hiddenMarks} {plural(hiddenMarks, "marcado oculto", "marcados ocultos")}
                </b>{" "}
                por la búsqueda (siguen contando)
              </>
            ) : null}
          </p>
          <div className="-m-1.5 min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 [scrollbar-color:var(--color-line-strong)_transparent] [scrollbar-width:thin]">
            {visible.length > 0 ? (
              // Filas de alto fijo: todas las tarjetas miden lo mismo, tengan el nombre que tengan y estén como estén.
              <ul className="grid auto-rows-[5.5rem] grid-cols-[repeat(auto-fill,minmax(200px,1fr))] content-start gap-2 max-[700px]:grid-cols-1">
                {visible.map((item) => {
                  const mark = markOf(marks, kind, item.id);
                  const added = inBuild.get(item.id);
                  const blocked = room === 0 && !mark && !added;
                  return (
                    <li key={item.id} className="h-full min-w-0">
                      <label title={item.name} className={`relative block h-full ${added ? "cursor-default" : blocked ? "cursor-not-allowed" : "cursor-pointer"}`}>
                        <input
                          type="checkbox"
                          checked={Boolean(mark || added)}
                          disabled={Boolean(added)}
                          aria-disabled={blocked || undefined}
                          onChange={() => toggle(item)}
                          className="peer sr-only"
                        />
                        <span
                          className={`relative flex h-full items-center gap-2.5 overflow-hidden border px-2.5 py-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-brass ${
                            mark
                              ? "border-brass bg-hull-2"
                              : added
                                ? "border-dashed border-line bg-transparent"
                                : "border-line bg-hull hover:border-brass"
                          }`}
                        >
                          <BuildItemIcon icon={item.icon} small />
                          <span className="min-w-0 flex-1">
                            <span
                              className={`line-clamp-2 min-h-[2.5em] text-sm leading-tight wrap-anywhere ${added ? "font-medium text-soft" : "font-semibold"}`}
                            >
                              {item.name}
                            </span>
                            {/* El lugar de la etiqueta siempre está reservado: marcar no agranda la tarjeta. */}
                            <span
                              aria-hidden={mark || added ? undefined : true}
                              className={`mt-1 flex w-fit max-w-full items-center gap-1 border px-1.5 py-[3px] text-xs leading-tight font-semibold whitespace-nowrap ${
                                mark
                                  ? "border-ivory bg-ivory text-void"
                                  : added
                                    ? "border-line-strong text-ivory"
                                    : "invisible border-line-strong"
                              }`}
                            >
                              <CheckIcon className="mt-px size-3 flex-none fill-none stroke-current stroke-[2.4]" />
                              <span className="min-w-0 truncate">
                                {mark
                                  ? `Entra como ${mark.priority}`
                                  : added
                                    ? `En la build · ${added.priority}`
                                    : "Entra como S"}
                              </span>
                            </span>
                          </span>
                          <span
                            aria-hidden="true"
                            className={`grid size-6 flex-none place-items-center rounded-xs border-[1.5px] ${
                              mark || added ? "border-brass bg-brass" : "border-line-strong bg-void"
                            }`}
                          >
                            <CheckIcon
                              className={`size-4 fill-none stroke-void stroke-[2.4] ${mark || added ? "" : "opacity-0"}`}
                            />
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div role="status" className="grid gap-3 border border-dashed border-line-strong px-4 py-6 text-center text-mute">
                <p>
                  <b className="text-ivory">
                    {query.trim() ? `Nada coincide con “${query.trim()}”` : "No hay nada para mostrar"}
                  </b>
                  {path && scope === "path" ? ` en los conos de ${path.label}` : ""}.
                </p>
                <p className="text-sm">Lo que ya marcaste o cargaste se conserva.</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {query.trim() && (
                    <button
                      type="button"
                      className={PANEL_BUTTON}
                      onClick={() => {
                        setQuery("");
                        searchRef.current?.focus();
                      }}
                    >
                      Borrar la búsqueda
                    </button>
                  )}
                  {path && scope === "path" && (
                    <button type="button" className={PANEL_BUTTON} onClick={() => setScope("all")}>
                      Probar en todas las vías
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside
          aria-labelledby={`${id}-marcados`}
          className={`chamfer flex min-h-0 flex-col gap-2.5 bg-hull-2 p-3.5 max-[700px]:flex-1 ${tab === "cat" ? "max-[700px]:hidden" : ""}`}
        >
          <div className="flex min-h-11 items-center justify-between gap-2">
            <h3 id={`${id}-marcados`} className="text-lg leading-tight font-semibold">
              Para agregar <span className="font-mono text-sm font-medium text-mute tabular-nums">{mine.length}</span>
            </h3>
            {mine.length > 0 && (
              <button type="button" onClick={clearAll} className={`${PANEL_BUTTON} px-3 text-sm`}>
                Desmarcar todo
              </button>
            )}
          </div>
          <div>
            <p className="mb-1.5 text-sm text-mute">Todos en prioridad</p>
            <TierSegmented<BuildPriority | "">
              label="Todos en prioridad"
              value={mine.length > 0 ? (everyone ?? "") : defaultPriority}
              options={PRIORITY_OPTIONS.map((option) => ({
                ...option,
                name: `Poner ${mine.length > 0 ? "todos los marcados" : "lo que marques"} en prioridad ${option.value}`,
              }))}
              onChange={(value) => value && setAll(value)}
              className="inline-flex"
            />
          </div>
          <p className="min-h-[42px] text-sm text-mute">Reparte a los marcados y queda para los próximos.</p>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-color:var(--color-line-strong)_transparent] [scrollbar-width:thin]">
            {mine.length > 0 ? (
              <ul ref={trayRef} className="grid content-start gap-2">
                {mine.map((mark) => (
                  <li key={mark.id} className="grid gap-2 border border-line bg-hull px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <b className="min-w-0 text-sm leading-tight font-semibold wrap-anywhere">{nameOf(mark.id)}</b>
                      <span data-unmark={mark.id} className="contents">
                        <IconButton
                          icon="close"
                          label={`Desmarcar ${nameOf(mark.id)}`}
                          onClick={() => unmark(mark.id)}
                        />
                      </span>
                    </div>
                    <TierSegmented
                      label={`Prioridad de ${nameOf(mark.id)}`}
                      value={mark.priority}
                      options={PRIORITY_OPTIONS}
                      onChange={(priority) => {
                        onMarks(setMarkPriority(marks, kind, mark.id, priority));
                        say(`${nameOf(mark.id)}: prioridad ${priority}.`);
                      }}
                      className="inline-flex justify-self-start"
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="grid h-full place-content-center border border-dashed border-line-strong p-4 text-center text-mute">
                Nada marcado todavía.
                <span className="text-sm">Tocá {noun} de la lista para elegir varios de una vez.</span>
              </p>
            )}
          </div>
          <div className="max-[700px]:hidden">
            <button
              type="button"
              onClick={add}
              aria-disabled={mine.length === 0 || excess > 0}
              className={`${PANEL_PRIMARY_BUTTON} w-full`}
            >
              {addLabel(false)}
            </button>
          </div>
        </aside>
      </div>

      <div className="flex flex-none items-center justify-between gap-3 border-t border-line-strong bg-hull-2 px-3 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] min-[701px]:hidden">
        <span className="font-mono text-sm font-medium tabular-nums">
          {mine.length} {plural(mine.length, "marcado", "marcados")}
        </span>
        <button type="button" onClick={add} aria-disabled={mine.length === 0 || excess > 0} className={PANEL_PRIMARY_BUTTON}>
          {addLabel(true)}
        </button>
      </div>

      {/* El resto de la página queda inerte con el modal abierto: este aviso vive adentro. */}
      <p aria-live="polite" className="sr-only">
        <span key={live.count}>{live.text}</span>
      </p>
    </div>
  );
}

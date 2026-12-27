import { useMemo, useState, type RefObject } from "react";
import type { PathId } from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { CatalogItem } from "../interfaces/build-draft.interface";
import type { BuildPriority } from "../interfaces/publish.interface";
import { searchCatalog } from "../utils/build-draft";
import { BUILD_PRIORITIES } from "../utils/publish-request";
import { nextFocusId } from "../utils/tier-draft";
import { BuildItemIcon } from "./BuildItemIcon";
import { TierSegmented } from "./TierSegmented";

const DESTINATIONS = BUILD_PRIORITIES.map((priority) => ({
  value: priority,
  text: priority,
  name: `Agregar con prioridad ${priority}`,
}));

interface BuildPickerProps {
  id: string;
  /** Lo que se busca, en plural: "conos de luz". */
  noun: string;
  items: readonly CatalogItem[];
  added: ReadonlySet<number>;
  /** Vía del personaje, solo para los conos. */
  path?: { id: PathId; label: string };
  searchRef: RefObject<HTMLInputElement | null>;
  /** Devuelve false si no se pudo agregar. */
  onAdd: (item: CatalogItem, priority: BuildPriority) => boolean;
  onAnnounce: (text: string) => void;
}

/** Buscador del catálogo: cada toque agrega un ítem con la prioridad elegida. */
export function BuildPicker({
  id,
  noun,
  items,
  added,
  path,
  searchRef,
  onAdd,
  onAnnounce,
}: BuildPickerProps) {
  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState<BuildPriority>("S");
  const [scope, setScope] = useState<"path" | "all">("path");
  const pathId = path && scope === "path" ? path.id : null;
  const visible = useMemo(
    () => searchCatalog(items, query, pathId, added),
    [items, query, pathId, added],
  );

  const add = (item: CatalogItem, button: HTMLButtonElement) => {
    // El botón desaparece al agregar: el foco pasa al siguiente o al buscador.
    const next = nextFocusId(
      visible.map((current) => current.id),
      item.id,
    );
    const target =
      next === null
        ? searchRef.current
        : button.closest("ul")?.querySelector<HTMLButtonElement>(`[data-catalog="${next}"]`);
    if (onAdd(item, priority)) target?.focus({ preventScroll: true });
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    const count = searchCatalog(items, value, pathId, added).length;
    onAnnounce(count === 1 ? "1 resultado" : `${count} resultados`);
  };

  return (
    <div
      id={id}
      className="chamfer mt-4 flex min-w-0 flex-col gap-3.5 bg-hull p-3.5 min-[701px]:p-[18px]"
    >
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <p className="mb-1.5 text-sm text-mute">Agregar con prioridad</p>
          <TierSegmented
            label="Agregar con prioridad"
            value={priority}
            options={DESTINATIONS}
            onChange={setPriority}
            className="inline-flex"
          />
        </div>
        {path && (
          <div>
            <p className="mb-1.5 text-sm text-mute">Vía</p>
            <TierSegmented
              label="Vía"
              value={scope}
              options={[
                { value: "path", text: path.label },
                { value: "all", text: "Todas" },
              ]}
              onChange={setScope}
              className="inline-flex"
            />
          </div>
        )}
      </div>
      <input
        ref={searchRef}
        type="search"
        value={query}
        onChange={(event) => changeQuery(event.target.value)}
        aria-label={`Buscar ${noun}`}
        placeholder={`Buscar ${noun}…`}
        autoComplete="off"
        className={`h-11 w-full min-w-0 flex-none rounded-xs border border-line-strong bg-hull px-3 text-ivory placeholder:text-faint hover:border-brass ${FOCUS_RING}`}
      />
      <ul className="grid max-h-[340px] grid-cols-[repeat(auto-fill,minmax(92px,1fr))] content-start gap-x-1 gap-y-2.5 overflow-y-auto overscroll-contain p-[5px] [scrollbar-color:var(--color-line-strong)_transparent] [scrollbar-width:thin]">
        {visible.map((item) => (
          <li key={item.id} className="min-w-0">
            <button
              type="button"
              data-catalog={item.id}
              title={item.name}
              aria-label={`Agregar ${item.name} con prioridad ${priority}`}
              onClick={(event) => add(item, event.currentTarget)}
              className={`flex w-full flex-col items-center gap-1.5 rounded-xs p-1.5 text-center text-[13px] leading-[1.2] text-mute hover:bg-hull-2 hover:text-ivory ${FOCUS_RING}`}
            >
              <BuildItemIcon icon={item.icon} />
              <span aria-hidden="true" className="line-clamp-3 w-full wrap-break-word hyphens-auto">
                {item.name}
              </span>
            </button>
          </li>
        ))}
        {visible.length === 0 && (
          <li className="col-span-full text-sm text-mute">
            {query.trim() ? "Nada coincide con la búsqueda." : "No queda nada para agregar."}
          </li>
        )}
      </ul>
    </div>
  );
}

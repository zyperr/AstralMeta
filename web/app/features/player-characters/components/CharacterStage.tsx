"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import { ModalDialog } from "../../../core/components/ModalDialog";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import { Stars } from "../../../core/components/Stars";
import { useMediaQuery } from "../../../core/hooks/useMediaQuery";
import { ELEMENTS, PATHS } from "../../../core/utils/game.meta";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { CharacterCatalog, PlayerCharacter } from "../interfaces/player-character.interface";
import { displayName } from "../utils/player-character.utils";
import type { SlotStatus } from "../utils/editor-view";
import { neighborSlot, SLOT_LABEL, SLOT_TITLE, type SlotId, slotSummary } from "../utils/slots";
import { CatalogImage } from "./CatalogImage";
import { ArrowIcon, CloseIcon, ConeIcon, PenIcon, PlusIcon, RelicIcon, TreeIcon } from "./GameIcons";
import { WarnIcon } from "../../../core/components/StatusIcons";
import { ConePanel, EidolonPanel, RelicPanel, TracesPanel } from "./SlotPanels";
import { SourceTag } from "./SourceTag";
import { EnkaCredit } from "./EnkaCredit";

interface CharacterStageProps {
  character: PlayerCharacter;
  /** Del catálogo público; null si no se pudo leer. */
  catalog: CharacterCatalog | null;
}

export const LEFT: SlotId[] = ["HEAD", "HAND", "BODY"];
export const RIGHT: SlotId[] = ["FOOT", "NECK", "OBJECT"];
export const STRIP: SlotId[] = ["cone", "traces", "eidolons"];
export const DESKTOP = "(min-width: 48rem)";

/**
 * Detalle de un personaje guardado, solo lectura (R21): el personaje al centro y sus nueve ranuras
 * alrededor. Tocar una abre su detalle: en móvil, una hoja modal (65 % del alto, el fondo queda quieto e
 * inerte) con flechas para recorrer las ranuras; en escritorio, un panel al costado. La edición (T10) se
 * suma sobre estas mismas ranuras.
 */
export function CharacterStage({ character, catalog }: CharacterStageProps) {
  const [open, setOpen] = useState<SlotId | null>(null);
  const desktop = useMediaQuery(DESKTOP);
  const slotRefs = useRef<Partial<Record<SlotId, HTMLButtonElement | null>>>({});
  const restoreRef = useRef<HTMLElement | null>(null);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const { title, subtitle } = displayName(character);
  const element = character.element ? ELEMENTS[character.element] : null;
  const path = character.path ? PATHS[character.path] : null;

  // El foco vuelve a la ranura que quedó abierta (con las flechas puede ser otra que la que se tocó).
  useEffect(() => {
    if (open) restoreRef.current = slotRefs.current[open] ?? null;
  }, [open]);

  // En escritorio el panel no es modal: al abrirlo, el foco pasa a su título.
  useEffect(() => {
    if (open && desktop) panelHeadingRef.current?.focus();
  }, [open, desktop]);

  const close = () => {
    const slot = open;
    setOpen(null);
    if (slot && desktop) slotRefs.current[slot]?.focus();
  };

  const slot = (id: SlotId) => (
    <SlotButton
      key={id}
      id={id}
      character={character}
      selected={open === id}
      buttonRef={(element) => {
        slotRefs.current[id] = element;
      }}
      onOpen={() => setOpen(id)}
    />
  );

  const panel = open && (
    <SlotPanel
      title={SLOT_TITLE[open]}
      titleId={titleId}
      headingRef={panelHeadingRef}
      onClose={close}
      nav={
        desktop
          ? null
          : {
              prev: SLOT_TITLE[neighborSlot(open, -1)],
              next: SLOT_TITLE[neighborSlot(open, 1)],
              go: (delta) => setOpen(neighborSlot(open, delta)),
            }
      }
    >
      <SlotBody slot={open} character={character} catalog={catalog} />
    </SlotPanel>
  );

  return (
    <div className="relative isolate flex flex-1 flex-col overflow-clip">
      <SkyOrbits />
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-3 pb-16 md:pt-8">
        <div className="flex items-center justify-between gap-3">
          <Link
            href={ROUTES.misPersonajes}
            className={`-ml-2 inline-flex min-h-12 items-center gap-1 px-2 text-sm font-semibold text-brass ${FOCUS_RING}`}
          >
            <ArrowIcon direction="back" />
            Mis personajes
          </Link>
          <div className="flex items-center gap-3">
            <SourceTag source={character.source} updatedAt={character.updatedAt} />
            <Link
              href={ROUTES.misPersonajeEditar(character.id)}
              className={`inline-flex min-h-12 items-center gap-2 rounded-xs border border-brass px-4 text-sm font-semibold text-brass transition-colors hover:bg-brass hover:text-void ${FOCUS_RING}`}
            >
              <PenIcon className="size-4" />
              Editar
            </Link>
          </div>
        </div>

        <div className="mt-2 grid gap-x-10 md:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
          <div className="mx-auto w-full max-w-[40rem] min-w-0">
            <header className={`${PAGE_HEADER_CLASS} !flex-nowrap !items-start !gap-3 !pb-4`}>
              <div className="flex min-w-0 flex-col gap-2">
                <h1 className="font-display text-[clamp(1.6rem,7vw,2.2rem)] leading-[1.1] font-bold tracking-[-0.02em] break-words">
                  {title}
                </h1>
                {subtitle && <p className="text-sm text-mute">{subtitle}</p>}
                <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-soft">
                  {element && (
                    <span className="flex items-center gap-1.5">
                      <span aria-hidden="true" className="size-2.5 rotate-45" style={{ background: element.color }} />
                      {element.label}
                    </span>
                  )}
                  {path && character.path && (
                    <span className="flex items-center gap-1.5">
                      <PathGlyph path={character.path} className="size-4" />
                      {path.label}
                    </span>
                  )}
                  {character.rarity !== null && <Stars count={character.rarity} size={14} className="text-gold" />}
                </p>
              </div>
              <p className="flex min-h-12 shrink-0 items-center gap-2 border border-line-strong px-3 font-mono text-sm font-semibold text-brass">
                Nv {character.level}
                <span className="text-xs font-medium text-soft">Asc. {character.promotion}</span>
              </p>
            </header>

            <div className="mt-6 grid grid-cols-[72px_minmax(0,1fr)_72px] items-stretch gap-2.5 md:grid-cols-[88px_minmax(0,1fr)_88px] md:gap-4">
              <div className="flex flex-col justify-between gap-2.5">{LEFT.map(slot)}</div>
              <Portrait character={character} title={title} elementColor={element?.color ?? null} />
              <div className="flex flex-col justify-between gap-2.5">{RIGHT.map(slot)}</div>
            </div>
            <div className="mt-3.5 grid grid-cols-3 gap-2.5 md:mx-auto md:max-w-[22rem] md:gap-4">{STRIP.map(slot)}</div>

            <p className="mt-5 text-sm leading-normal text-mute">
              Tocá una ranura para ver su detalle. Esto es lo que guardamos: con &quot;Editar&quot; corregís el nivel, los Eidolones, las trazas y el cono.
            </p>
            <div className="mt-2">
              <EnkaCredit />
            </div>
          </div>

          {/* Escritorio: panel al costado, siempre en su lugar para que nada se corra. */}
          <aside
            aria-label="Detalle de la ranura"
            onKeyDown={(event) => {
              if (event.key === "Escape" && open) {
                event.preventDefault();
                close();
              }
            }}
            className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] min-h-[24rem] self-start border border-line-strong bg-hull md:flex md:flex-col"
          >
            {desktop && panel ? (
              panel
            ) : (
              <p className="p-5 text-sm leading-normal text-mute">
                Elegí una ranura para ver su detalle: reliquias con sus stats, el cono de luz, las trazas y los Eidolones.
              </p>
            )}
          </aside>
        </div>
      </main>

      <ModalDialog
        open={!desktop && open !== null}
        variant="sheet"
        labelledBy={titleId}
        restoreFocusRef={restoreRef}
        onClose={close}
      >
        {!desktop && panel}
      </ModalDialog>
    </div>
  );
}

export function Portrait({
  character,
  title,
  elementColor,
}: {
  character: PlayerCharacter;
  title: string;
  elementColor: string | null;
}) {
  return (
    <div
      style={{ "--cut": "14px", "--el": elementColor ?? "var(--color-brass)" } as CSSProperties}
      className="relative isolate min-h-64 md:min-h-[26rem]"
    >
      <span aria-hidden="true" className="chamfer absolute inset-0 -z-10 bg-line-strong" />
      <div className="chamfer absolute inset-px -z-10 overflow-hidden bg-hull">
        {character.portrait ? (
          <Image
            src={character.portrait}
            alt={`Retrato de ${title}`}
            fill
            priority
            sizes="(min-width: 768px) 420px, 50vw"
            className="object-cover object-[50%_12%]"
          />
        ) : (
          <span aria-hidden="true" className="grid size-full place-items-center text-faint">
            <CatalogImage src={null} size={64} />
          </span>
        )}
        <span
          aria-hidden="true"
          className="absolute inset-0 [background:radial-gradient(90%_55%_at_50%_100%,rgb(10_12_26/0.55),transparent_70%),radial-gradient(80%_50%_at_50%_0%,color-mix(in_srgb,var(--el)_35%,transparent),transparent_70%)]"
        />
      </div>
    </div>
  );
}

interface SlotButtonProps {
  id: SlotId;
  character: PlayerCharacter;
  selected: boolean;
  buttonRef: (element: HTMLButtonElement | null) => void;
  onOpen: () => void;
  /** Solo en el editor: la marca de la ranura (corregir, vacía o editada). Va con texto y con ícono, no solo con color. */
  status?: SlotStatus | null;
  /** Lo que dice la ranura para el nombre accesible; por defecto, lo de la vista de solo lectura. */
  summary?: string;
}

const STATUS_TEXT: Record<SlotStatus, string> = { bad: "Corregir", empty: "Vacía", edited: "Editada" };

function StatusMark({ status }: { status: SlotStatus }) {
  const Icon = status === "bad" ? WarnIcon : status === "edited" ? PenIcon : PlusIcon;
  return (
    <span
      aria-hidden="true"
      className={`absolute top-1 right-1 grid size-[18px] place-items-center rounded-full border bg-void ${
        status === "bad" ? "border-error text-error" : status === "edited" ? "border-brass text-brass" : "border-line-strong text-mute"
      }`}
    >
      <Icon className="size-2.5" />
    </span>
  );
}

export function SlotButton({ id, character, selected, buttonRef, onOpen, status = null, summary }: SlotButtonProps) {
  const relic = character.relics.find((r) => r.slot === id);
  const cone = character.lightCone;
  const isRelic = id !== "cone" && id !== "traces" && id !== "eidolons";
  const empty = (isRelic && !relic) || (id === "cone" && !cone);

  let glyph: ReactNode;
  if (id === "eidolons") glyph = <b className="font-mono text-xl text-brass">E{character.eidolon}</b>;
  else if (id === "traces") glyph = <TreeIcon className="size-7 text-brass" />;
  else if (id === "cone") glyph = cone ? <CatalogImage src={cone.icon} size={46} className="bg-transparent" /> : <ConeIcon className="size-6 text-faint" />;
  else glyph = relic ? <CatalogImage src={relic.icon} size={46} className="bg-transparent" /> : <RelicIcon className="size-6 text-faint" />;

  const level = relic?.level ?? (id === "cone" && cone ? cone.level : null);

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={selected}
      aria-label={`${SLOT_TITLE[id]}: ${summary ?? slotSummary(character, id)}${status ? `. ${STATUS_TEXT[status]}` : ""}`}
      onClick={onOpen}
      className={`group flex w-full flex-col items-center gap-1.5 rounded-xs text-soft ${FOCUS_RING}`}
    >
      <span style={{ "--cut": "10px" } as CSSProperties} className="relative isolate grid h-[72px] w-full place-items-center md:h-[84px]">
        <span
          aria-hidden="true"
          className={`chamfer absolute inset-0 -z-10 transition-colors ${
            selected ? "bg-brass" : empty ? "bg-line" : "bg-line-strong group-hover:bg-brass"
          }`}
        />
        <span aria-hidden="true" className={`chamfer absolute inset-px -z-10 ${selected ? "bg-hull-2" : empty ? "bg-void" : "bg-hull"}`} />
        {glyph}
        {status && <StatusMark status={status} />}
        {level !== null && (
          <span className="absolute right-1 bottom-1 border border-line-strong bg-void px-1 font-mono text-[11px] leading-4 font-medium text-ivory">
            {id === "cone" ? level : `+${level}`}
          </span>
        )}
      </span>
      <span className={`text-xs leading-none font-semibold ${selected ? "text-brass" : ""}`}>{SLOT_LABEL[id]}</span>
    </button>
  );
}

interface SlotPanelProps {
  title: string;
  titleId: string;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
  /** Flechas anterior y siguiente con el título de cada vecina; null en el panel de escritorio. */
  nav: { prev: string; next: string; go: (delta: 1 | -1) => void } | null;
  children: ReactNode;
  /** Fijo abajo de la hoja (el editor repite ahí "Guardar", que la hoja modal tapa). */
  footer?: ReactNode;
}

const ICON_BUTTON = `grid size-12 shrink-0 place-items-center rounded-xs border border-transparent text-soft transition-colors hover:border-brass hover:text-brass ${FOCUS_RING}`;

/** Hoja o panel de una ranura: título, flechas ‹ › y cerrar. El contenido lo pone quien la usa. */
export function SlotPanel({ title, titleId, headingRef, onClose, nav, children, footer }: SlotPanelProps) {
  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-labelledby={titleId}>
      <div className="flex shrink-0 items-center gap-1 border-b border-line py-1.5 pr-2 pl-4">
        <h2 id={titleId} ref={headingRef} tabIndex={-1} className="mr-auto font-body text-lg font-semibold outline-none">
          {title}
        </h2>
        {nav && (
          <>
            <button type="button" onClick={() => nav.go(-1)} aria-label={`Anterior: ${nav.prev}`} className={ICON_BUTTON}>
              <ArrowIcon direction="left" />
            </button>
            <button type="button" onClick={() => nav.go(1)} aria-label={`Siguiente: ${nav.next}`} className={ICON_BUTTON}>
              <ArrowIcon direction="right" />
            </button>
          </>
        )}
        <button type="button" onClick={onClose} aria-label={`Cerrar ${title}`} className={`${ICON_BUTTON} border-line-strong`}>
          <CloseIcon />
        </button>
      </div>
      {/* Cambiar de ranura vuelve a montar el cuerpo: el scroll arranca arriba. */}
      <div
        key={title}
        tabIndex={0}
        aria-label={`Detalle de ${title}`}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] ${FOCUS_RING} focus-visible:outline-offset-[-2px]`}
      >
        {children}
      </div>
      {footer}
      <p role="status" className="sr-only">
        {title}
      </p>
    </section>
  );
}

function SlotBody({ slot, character, catalog }: { slot: SlotId; character: PlayerCharacter; catalog: CharacterCatalog | null }) {
  if (slot === "cone") return <ConePanel cone={character.lightCone} />;
  if (slot === "traces") return <TracesPanel character={character} catalog={catalog} />;
  if (slot === "eidolons") return <EidolonPanel character={character} catalog={catalog} />;
  return <RelicPanel relic={character.relics.find((r) => r.slot === slot)} />;
}

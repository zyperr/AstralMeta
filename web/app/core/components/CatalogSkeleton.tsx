import { Fragment, type ReactNode } from "react";
import { CardGrid } from "./CardGrid";
import { CatalogLayout } from "./CatalogLayout";
import { PAGE_HEADER_CLASS } from "./filters/PageHeader";

const CHIP = "block h-[34px] flex-none rounded-xs border border-line bg-hull";
const CHIPS =
  "flex flex-wrap gap-2 max-menu:-my-1.5 max-menu:-ml-1.5 max-menu:flex-nowrap max-menu:overflow-x-hidden max-menu:py-1.5 max-menu:pl-1.5";
const BLEED = "max-menu:-mr-4 max-menu:pr-4 md:max-menu:-mr-6 md:max-menu:pr-6";
const BAR = "block rounded-xs bg-line";

/** Relación de aspecto de la imagen de la tarjeta (literales completos para que Tailwind los detecte). */
const ASPECT_CLASS = {
  "3/4": "aspect-[3/4]",
  "3/3.7": "aspect-[3/3.7]",
} as const;

interface ChipRowSkeleton {
  /** Anchos literales de cada chip (render determinista), p. ej. "w-16". */
  chips: readonly string[];
  /** Fila con el select de orden a la derecha (como la fila de rareza del catálogo real). */
  sort?: boolean;
}

interface CatalogSkeletonProps {
  /** Texto para lectores de pantalla, p. ej. "Cargando personajes…". */
  label: string;
  /** Ancho literal del título, p. ej. "w-80". */
  titleWidth: string;
  /** Insignia de parche junto al título. */
  patch?: boolean;
  /** Nodos del PathRail (incluido "Todas"); si falta, no hay rail ni píldoras móviles. */
  railCount?: number;
  /** Filas de chips de la barra de filtros. */
  rows: readonly ChipRowSkeleton[];
  /** UNA tarjeta esqueleto, incluido su `<li>`. */
  card: ReactNode;
  /** Cantidad de tarjetas (12 por defecto). */
  cardCount?: number;
  /** Tamaño de la grilla (ver `CardGrid`). */
  gridSize?: "md" | "sm";
  /** Título de grupo antes de la grilla (materiales). */
  groupTitle?: boolean;
  /** Contenido del detalle lateral de escritorio (conos de luz). */
  detail?: ReactNode;
}

/**
 * Esqueleto de carga de los catálogos. Reutiliza `CatalogLayout` (en modo `pending`) y `CardGrid`,
 * así la estructura sigue a la del catálogo real. Cada pantalla solo aporta lo que cambia:
 * chips, tarjeta y detalle. Es un componente de servidor.
 */
export function CatalogSkeleton({
  label,
  titleWidth,
  patch,
  railCount,
  rows,
  card,
  cardCount = 12,
  gridSize,
  groupTitle,
  detail,
}: CatalogSkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal"
    >
      <span className="sr-only">{label}</span>
      <CatalogLayout
        pending
        header={
          <header className={PAGE_HEADER_CLASS}>
            <div>
              <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5">
                <span
                  className={`block h-[calc(clamp(2rem,4.4vw,3.1rem)*1.05)] ${titleWidth} max-w-full rounded-xs bg-hull-2`}
                />
                {patch && <span className="slant block h-[34px] w-28 bg-hull-2" />}
              </div>
              <div className="mt-3 w-[56ch] max-w-full">
                <div className="flex h-[1.5em] items-center">
                  <span className="block h-3.5 w-full rounded-xs bg-hull-2" />
                </div>
                <div className="flex h-[1.5em] items-center">
                  <span className="block h-3.5 w-3/4 rounded-xs bg-hull-2" />
                </div>
              </div>
            </div>
            <div className="min-w-0 flex-[0_1_380px]">
              <span className="block h-11 w-full rounded-xs border border-line bg-hull/85" />
            </div>
          </header>
        }
        rail={
          railCount ? (
            <div className="flex gap-2 max-menu:hidden menu:sticky menu:top-5 menu:z-20 menu:flex-col menu:items-center menu:gap-3.5 menu:self-start">
              {Array.from({ length: railCount }, (_, i) => (
                <span key={i} className="relative grid size-[52px] flex-none place-items-center">
                  <span className="block size-[38px] rotate-45 border border-line-strong bg-hull" />
                </span>
              ))}
            </div>
          ) : undefined
        }
        filters={
          <div className="-mt-3 grid grid-cols-1 gap-2.5 border-b border-transparent pt-3 pb-[11px] max-menu:-mx-4 max-menu:px-4 menu:-mt-5 menu:pt-5 md:max-menu:-mx-6 md:max-menu:px-6">
            {railCount ? (
              <div className="flex gap-2 overflow-x-hidden px-0.5 pt-0.5 pb-1 menu:hidden">
                {Array.from({ length: railCount }, (_, i) => (
                  <span
                    key={i}
                    className="block h-11 w-28 flex-none rounded-full border border-line bg-hull"
                  />
                ))}
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-3 max-menu:gap-2.5">
              {rows.map((row, r) =>
                row.sort ? (
                  <div
                    key={r}
                    className="flex items-center justify-between gap-x-4 max-menu:flex-nowrap menu:flex-wrap menu:gap-y-3"
                  >
                    <div className={`${CHIPS} max-menu:min-w-0 max-menu:flex-1`}>
                      {row.chips.map((width, i) => (
                        <span key={i} className={`${CHIP} ${width}`} />
                      ))}
                    </div>
                    <span className="block h-[34px] w-44 flex-none rounded-xs border border-line bg-hull max-md:w-32" />
                  </div>
                ) : (
                  <div key={r} className={`${CHIPS} ${BLEED}`}>
                    {row.chips.map((width, i) => (
                      <span key={i} className={`${CHIP} ${width}`} />
                    ))}
                  </div>
                ),
              )}
            </div>
          </div>
        }
        resultsBar={
          <div className="mt-[22px] mb-4 flex h-[1.5em] items-center text-[13.5px]">
            <span className="block h-4 w-28 rounded-xs bg-hull-2" />
          </div>
        }
        detail={detail ? { label: "Detalle", children: detail } : undefined}
      >
        {groupTitle && <span className="mb-3 block h-7 w-56 rounded-xs bg-hull-2" />}
        <CardGrid size={gridSize}>
          {Array.from({ length: cardCount }, (_, i) => (
            <Fragment key={i}>{card}</Fragment>
          ))}
        </CardGrid>
      </CatalogLayout>
    </div>
  );
}

/** Tarjeta esqueleto con esquinas cortadas de personajes y conos de luz (solo cambia la proporción de la imagen). */
export function PortraitCardSkeleton({ aspect }: { aspect: keyof typeof ASPECT_CLASS }) {
  return (
    <li>
      <div className="relative block w-full">
        <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
        <span className="chamfer relative m-px block overflow-hidden bg-hull">
          <span className={`block ${ASPECT_CLASS[aspect]} bg-hull-2`} />
          <span className="relative block px-3 pt-2.5 pb-3">
            <span className="block h-[2.5em] text-sm leading-tight">
              <span className="flex h-[1.25em] items-center">
                <span className={`${BAR} h-3.5 w-full`} />
              </span>
              <span className="flex h-[1.25em] items-center">
                <span className={`${BAR} h-3.5 w-2/3`} />
              </span>
            </span>
            <span className="mt-1.5 flex h-4 items-center">
              <span className={`${BAR} h-3 w-1/2`} />
            </span>
          </span>
        </span>
      </div>
    </li>
  );
}

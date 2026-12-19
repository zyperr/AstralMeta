import type { ReactNode, Ref } from "react";
import { SkyOrbits } from "./SkyOrbits";

const CONTAINER = "mx-auto max-w-[1480px] px-4 pt-7 pb-14 md:px-6 md:pt-10 md:pb-[72px]";
const CONTAINER_PENDING =
  "mx-auto max-w-[1480px] px-4 pt-7 pb-14 motion-safe:animate-pulse md:px-6 md:pt-10 md:pb-[72px]";
const GRID = "mt-7 grid grid-cols-1 gap-6 menu:grid-cols-[60px_minmax(0,1fr)] menu:gap-7";
const GRID_WITH_DETAIL =
  "mt-7 grid grid-cols-1 gap-6 menu:grid-cols-[60px_minmax(0,1fr)_400px] menu:gap-7";

interface CatalogLayoutProps {
  /** Cabecera de la página (`PageHeader`). */
  header: ReactNode;
  /** Columna izquierda de escritorio (`PathRail` con `className="max-menu:hidden"`). */
  rail?: ReactNode;
  /** Barra de filtros completa (`StickyFilterBar`). */
  filters: ReactNode;
  /** Barra de resultados (`ResultsBar`). */
  resultsBar: ReactNode;
  /** Grilla de resultados o estado vacío. */
  children: ReactNode;
  /**
   * Detalle lateral de escritorio. Requiere `rail`: el grid de tres columnas lo asume.
   * Es un objeto para que el `<aside>` exista aunque el contenido sea `null`.
   */
  detail?: { label: string; children: ReactNode };
  /** Ref del contenedor de resultados (destino del scroll al cambiar los filtros). */
  resultsRef?: Ref<HTMLDivElement>;
  /** Modo esqueleto: el contenedor va `aria-hidden` y con animación de pulso. */
  pending?: boolean;
}

/**
 * Estructura común de las pantallas de catálogo: órbitas de fondo, cabecera, columna de vías,
 * filtros, resultados y, opcionalmente, detalle lateral. No usa hooks, así que sirve también
 * desde componentes de servidor (esqueletos).
 *
 * La hoja de detalle móvil NO forma parte del layout: es un overlay modal propio de cada
 * catálogo y se renderiza como hermano (`<><CatalogLayout .../>{hoja}</>`).
 */
export function CatalogLayout({
  header,
  rail,
  filters,
  resultsBar,
  children,
  detail,
  resultsRef,
  pending,
}: CatalogLayoutProps) {
  const catalogo = (
    <>
      {filters}
      <div ref={resultsRef} className="scroll-mt-[calc(var(--filter-bar-h,0px)+12px)]">
        {resultsBar}
        {children}
      </div>
    </>
  );

  return (
    <>
      <SkyOrbits />
      <div
        className={pending ? CONTAINER_PENDING : CONTAINER}
        aria-hidden={pending ? true : undefined}
      >
        {header}
        {rail ? (
          <div className={detail ? GRID_WITH_DETAIL : GRID}>
            {rail}
            <section aria-label="Catálogo" className="min-w-0">
              {catalogo}
            </section>
            {detail && (
              <aside
                aria-label={detail.label}
                className="hidden [--cut:22px] [scrollbar-width:thin] menu:sticky menu:top-5 menu:block menu:max-h-[calc(100vh-40px)] menu:self-start menu:overflow-y-auto"
              >
                {detail.children}
              </aside>
            )}
          </div>
        ) : (
          <section aria-label="Catálogo" className="mt-7 min-w-0">
            {catalogo}
          </section>
        )}
      </div>
    </>
  );
}

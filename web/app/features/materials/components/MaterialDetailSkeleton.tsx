import { HEADING_RULE } from "../utils/material.styles";

const BAR = "block rounded-xs bg-line";
const TITLE_BAR = "block rounded-xs bg-hull-2";
const GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3";

/** Tarjeta vacía con la apariencia de Card (esquinas cortadas, borde-capa bg-line). */
function SkeletonCard({ className }: { className: string }) {
  return (
    <div className={`relative p-px ${className}`}>
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line" />
      <div className="chamfer relative h-full bg-hull" />
    </div>
  );
}

/** Esqueleto de la página de un material: mismas medidas que materials/[id]/page.tsx. */
export function MaterialDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal"
    >
      <span className="sr-only">Cargando material…</span>
      <div className="sky-orbits" aria-hidden="true" />
      <main aria-hidden="true" className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="motion-safe:animate-pulse">
          <div className="inline-flex h-10 w-44 items-center">
            <span className={`${TITLE_BAR} h-4 w-full`} />
          </div>

          <section className="mt-4">
            <div className="flex items-center gap-5">
              <span className="block size-24 flex-none rounded-xs border border-line bg-hull-2 sm:size-28" />
              <div className={`${HEADING_RULE} min-w-0 flex-1 pb-5`}>
                <span className={`${TITLE_BAR} h-9 w-2/3 md:h-11`} />
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="block h-[34px] w-24 rounded-xs border border-line bg-hull" />
              <span className="block h-[34px] w-44 rounded-xs border border-line bg-hull" />
            </div>
            <div className="mt-6 grid max-w-prose gap-2">
              <span className={`${BAR} h-4 w-full`} />
              <span className={`${BAR} h-4 w-full`} />
              <span className={`${BAR} h-4 w-2/3`} />
            </div>
          </section>

          <section className="mt-12">
            <div className={`${HEADING_RULE} pb-3`}>
              <span className={`${TITLE_BAR} h-7 w-48`} />
            </div>
            <div className="mt-5">
              <span className={`${TITLE_BAR} h-5 w-32`} />
              <div className={`mt-2 ${GRID}`}>
                {Array.from({ length: 3 }, (_, i) => (
                  <SkeletonCard key={i} className="h-[300px]" />
                ))}
              </div>
            </div>
          </section>

          <section className="mt-12">
            <div className={`${HEADING_RULE} pb-3`}>
              <span className={`${TITLE_BAR} h-7 w-64`} />
            </div>
            <div className={`mt-5 ${GRID}`}>
              {Array.from({ length: 6 }, (_, i) => (
                <SkeletonCard key={i} className="h-[190px]" />
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

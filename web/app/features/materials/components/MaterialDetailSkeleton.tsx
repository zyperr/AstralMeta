const BAR = "block rounded-xs bg-line";
const TITLE_BAR = "block rounded-xs bg-hull-2";

/** Línea de latón con rombo bajo los títulos (igual que la página [id]). */
const HEADING_RULE =
  "relative before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";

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
      <main aria-hidden="true" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="motion-safe:animate-pulse">
          <div className="inline-flex h-10 w-44 items-center">
            <span className={`${TITLE_BAR} h-4 w-full`} />
          </div>

          <div className="mt-4 grid gap-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10">
            <section>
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

            <section>
              <div className={`${HEADING_RULE} pb-3`}>
                <span className={`${TITLE_BAR} h-7 w-48`} />
              </div>
              <div className="mt-5 grid gap-2">
                {Array.from({ length: 4 }, (_, i) => (
                  <span key={i} className="block h-[72px] border border-line bg-hull" />
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

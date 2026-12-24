const BAR = "block rounded-xs bg-line";
const TITLE_BAR = "block rounded-xs bg-hull-2";
const CHIP_WIDTHS = ["w-16 md:w-24", "w-20 md:w-28", "w-14 md:w-20", "w-24 md:w-44"];
const STAT_BOXES = [0, 1, 2, 3];
const TAB_WIDTHS = ["w-16", "w-14", "w-16", "w-14", "w-14"];

/** Línea de latón con rombo bajo los títulos (igual que la página [id]). */
const HEADING_RULE =
  "relative before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";

/** Esqueleto del perfil de personaje: mismas medidas que la página [id] y CharacterStats. */
export function CharacterDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal"
    >
      <span className="sr-only">Cargando perfil del personaje…</span>
      <div className="sky-orbits" aria-hidden="true" />
      <main aria-hidden="true" className="mx-auto max-w-5xl px-4 pt-2 pb-6 sm:px-6 sm:pb-8 md:pt-8">
        <div className="motion-safe:animate-pulse">
          <div className="inline-flex h-10 w-44 items-center">
            <span className={`${TITLE_BAR} h-4 w-full`} />
          </div>

          {/* Misma grilla que la cabecera de la página [id]. La tarjeta Resumen no se dibuja: la
              mayoría de los personajes todavía no la tiene (igual que la build, que va vacía). */}
          <section className="mt-2 grid grid-cols-[clamp(88px,32vw,116px)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 md:mt-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10">
            <div className="relative row-span-2 aspect-[3/4] w-full [--cut:14px] md:row-span-1 md:[--cut:22px]">
              <span className="chamfer absolute inset-0 block bg-line-strong" />
              <span className="chamfer absolute inset-px block bg-hull-2" />
            </div>

            <div className="contents md:flex md:flex-col">
              <div className={`${HEADING_RULE} min-w-0 self-end pb-3 md:self-auto md:pb-5`}>
                <span className={`${TITLE_BAR} h-8 w-2/3 md:h-12`} />
              </div>
              <div className="flex min-w-0 flex-wrap gap-1.5 self-start md:mt-6 md:gap-2 md:self-auto">
                {CHIP_WIDTHS.map((width, i) => (
                  <span
                    key={i}
                    className={`block h-7 rounded-xs border border-line bg-hull md:h-[34px] ${width}`}
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="mt-10">
            <div className={`${HEADING_RULE} pb-3`}>
              <span className={`${TITLE_BAR} h-8 w-48`} />
            </div>
            <div className="mt-5 border border-dashed border-line-strong bg-hull/50 p-5">
              <div className="flex h-6 items-center">
                <span className={`${BAR} h-4 w-3/4`} />
              </div>
              <div className="mt-1 flex h-5 items-center">
                <span className={`${BAR} h-3 w-1/2`} />
              </div>
            </div>
          </section>

          <section className="mt-10">
            <div className={`${HEADING_RULE} pb-3`}>
              <span className={`${TITLE_BAR} h-8 w-48`} />
            </div>
            <div className="mt-5">
              <div className="relative [--cut:18px]">
                <span className="chamfer absolute inset-0 block bg-line-strong" />
                <div className="chamfer relative m-px bg-hull p-4 sm:p-6">
                  <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
                    <span className={`${BAR} h-9 w-40`} />
                    <span className={`${BAR} h-5 w-24`} />
                  </div>

                  <div className="mt-4">
                    <span className={`${BAR} h-5 w-12`} />
                    <span className="mt-2 block h-6 w-full rounded-full bg-line" />
                  </div>

                  <div className="mt-3 min-h-10">
                    <span className={`${BAR} h-5 w-28`} />
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {STAT_BOXES.map((i) => (
                      <div key={i} className="rounded-xs border border-line bg-void/60 p-3">
                        <span className={`${BAR} h-4 w-8`} />
                        <span className={`${BAR} mt-1 h-8 w-20`} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="mt-10">
            <div className={`${HEADING_RULE} pb-3`}>
              <span className={`${TITLE_BAR} h-8 w-48`} />
            </div>
            <div className="mt-5">
              <div className="flex h-11 items-center gap-4 border-b border-line">
                {TAB_WIDTHS.map((width, i) => (
                  <span key={i} className={`${BAR} h-4 ${width}`} />
                ))}
              </div>
              <div className="mt-4 relative [--cut:14px]">
                <span className="chamfer absolute inset-0 block bg-line-strong" />
                <div className="chamfer relative m-px bg-hull p-4 sm:p-5">
                  <div className="flex items-start gap-3 sm:gap-4">
                    <span className="block size-12 flex-none rounded-xs bg-void/60" />
                    <div className="min-w-0 flex-1">
                      <span className={`${BAR} h-4 w-24`} />
                      <span className={`${TITLE_BAR} h-7 w-48`} />
                      <span className={`${BAR} mt-2 h-7 w-32`} />
                    </div>
                  </div>
                  <div className="mt-4">
                    <span className={`${BAR} h-5 w-20`} />
                    <span className={`${BAR} mt-1 h-5 w-12`} />
                    <span className="mt-2 block h-6 w-full rounded-full bg-line" />
                  </div>
                  <div className="mt-4 flex flex-col gap-2">
                    <span className={`${BAR} h-5 w-full`} />
                    <span className={`${BAR} h-5 w-full`} />
                    <span className={`${BAR} h-5 w-5/6`} />
                    <span className={`${BAR} h-5 w-2/3`} />
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="mt-10">
            <div className={`${HEADING_RULE} pb-3`}>
              <span className={`${TITLE_BAR} h-8 w-40`} />
            </div>
            <div className="mt-5">
              <div className="relative [--cut:14px]">
                <span className="chamfer absolute inset-0 block bg-line-strong" />
                <div className="chamfer relative m-px bg-hull p-4 sm:p-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <span className="block h-[72px] rounded-xs bg-void/60" />
                    <span className="block h-[72px] rounded-xs bg-void/60" />
                  </div>
                  <span className="mt-4 block h-11 rounded-xs bg-void/60" />
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

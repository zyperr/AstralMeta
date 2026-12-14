const BLOCK = "block rounded bg-slate-800";
const PILLS = ["w-24", "w-28", "w-20", "w-44"];
const STAT_BOXES = [0, 1, 2, 3];

/** Esqueleto del perfil de personaje: mismas medidas que la página [id] y CharacterStats. */
export function CharacterDetailSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="min-h-screen bg-slate-900 font-body text-slate-50 antialiased"
    >
      <span className="sr-only">Cargando perfil del personaje…</span>
      <main aria-hidden="true" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="motion-safe:animate-pulse">
          <div className="inline-flex h-10 w-44 items-center">
            <span className={`${BLOCK} h-4 w-full`} />
          </div>

          <section className="mt-4 grid items-center gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10">
            <div className="relative mx-auto aspect-[3/4] w-full max-w-sm md:max-w-none">
              <span className="absolute inset-0 block rounded-xl bg-slate-800" />
            </div>

            <div>
              <span className={`${BLOCK} h-10 w-2/3 md:h-12`} />
              <div className="mt-5 flex flex-wrap gap-2">
                {PILLS.map((width, i) => (
                  <span
                    key={i}
                    className={`block h-8 rounded-full border border-slate-700 bg-slate-800 ${width}`}
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="mt-10">
            <span className={`${BLOCK} h-8 w-48`} />
            <div className="mt-4">
              <div className="rounded-xl border border-slate-700 bg-slate-800 p-4 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
                  <span className="block h-9 w-40 rounded bg-slate-700/60" />
                  <span className="block h-5 w-24 rounded bg-slate-700/60" />
                </div>

                <div className="mt-4">
                  <span className="block h-5 w-12 rounded bg-slate-700/60" />
                  <span className="mt-2 block h-6 w-full rounded-full bg-slate-700/60" />
                </div>

                <div className="mt-3 min-h-10">
                  <span className="block h-5 w-28 rounded bg-slate-700/60" />
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {STAT_BOXES.map((i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-slate-700 bg-slate-900/60 p-3"
                    >
                      <span className="block h-4 w-8 rounded bg-slate-700/60" />
                      <span className="mt-1 block h-8 w-20 rounded bg-slate-700/60" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="mt-10">
            <span className={`${BLOCK} h-8 w-48`} />
            <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-800/50 p-5">
              <div className="flex h-6 items-center">
                <span className="block h-4 w-3/4 rounded bg-slate-700/60" />
              </div>
              <div className="mt-1 flex h-5 items-center">
                <span className="block h-3 w-1/2 rounded bg-slate-700/60" />
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

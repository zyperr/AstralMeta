/** Anchos fijos de los chips de cada fila de filtros (render determinista). */
const ELEMENT_CHIPS = [
  "w-20",
  "w-24",
  "w-28",
  "w-24",
  "w-28",
  "w-24",
  "w-20",
  "w-28",
];
const PATH_CHIPS = [
  "w-20",
  "w-28",
  "w-32",
  "w-24",
  "w-28",
  "w-32",
  "w-24",
  "w-28",
  "w-32",
];
const RARITY_CHIPS = ["w-20", "w-20", "w-20"];

const BLOCK = "block rounded bg-slate-800";

function FilterRowSkeleton({ chips }: { chips: string[] }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
      <span className="flex h-5 w-20 flex-none items-center sm:h-9">
        <span className={`${BLOCK} h-4 w-14`} />
      </span>
      <div className="-mx-4 flex gap-2 overflow-x-hidden px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {chips.map((width, i) => (
          <span
            key={i}
            className={`block h-9 flex-none rounded-full border border-slate-700 bg-slate-800 ${width}`}
          />
        ))}
      </div>
    </div>
  );
}

/** Esqueleto del directorio de personajes: mismas medidas que CharacterDirectory + CharacterCard. */
export function CharacterDirectorySkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="min-h-screen bg-slate-900 font-body text-slate-50 antialiased"
    >
      <span className="sr-only">Cargando personajes…</span>
      <main
        aria-hidden="true"
        className="mx-auto w-full max-w-[90rem] px-4 pt-10 pb-20 sm:px-6 lg:px-10 lg:pt-14"
      >
        <div className="motion-safe:animate-pulse">
          <header className="max-w-3xl">
            <div className="h-10 sm:h-12">
              <span className={`${BLOCK} h-full w-80 max-w-full`} />
            </div>
            <div className="mt-3 max-w-[62ch]">
              <div className="flex h-[26px] items-center">
                <span className={`${BLOCK} h-4 w-full`} />
              </div>
              <div className="flex h-[26px] items-center">
                <span className={`${BLOCK} h-4 w-3/4`} />
              </div>
            </div>
          </header>

          <div className="mt-8 flex flex-col gap-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <span className="block h-11 flex-1 rounded-lg border border-slate-700 bg-slate-800 sm:max-w-md" />
              <span className="block h-11 w-48 rounded-lg border border-slate-700 bg-slate-800 sm:ml-auto" />
            </div>
            <FilterRowSkeleton chips={ELEMENT_CHIPS} />
            <FilterRowSkeleton chips={PATH_CHIPS} />
            <FilterRowSkeleton chips={RARITY_CHIPS} />
          </div>

          <div className="mt-8">
            <div className="mb-4 flex items-center justify-between gap-4 border-t border-slate-800 pt-4">
              <span className={`${BLOCK} h-5 w-28`} />
            </div>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 15 }, (_, i) => (
                <li key={i}>
                  <div className="flex flex-col overflow-hidden rounded-xl border border-slate-700/70 bg-slate-800">
                    <div className="relative aspect-[3/4]">
                      <div className="absolute inset-x-0 bottom-0 px-3 pb-3">
                        <span className="block h-4 w-2/3 rounded bg-slate-700" />
                        <span className="mt-2.5 block h-3 w-1/3 rounded bg-slate-700" />
                      </div>
                    </div>
                    <span className="block h-0.5 bg-slate-700" />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}

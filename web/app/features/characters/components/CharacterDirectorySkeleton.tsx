/** Anchos fijos de los chips (render determinista). */
const RARITY_CHIPS = ["w-16", "w-14", "w-14"];
const ELEMENT_CHIPS = ["w-16", "w-24", "w-28", "w-24", "w-28", "w-24", "w-20", "w-28"];

const CHIP = "block h-[34px] flex-none rounded-xs border border-line bg-hull";
const CHIPS =
  "flex flex-wrap gap-2 max-menu:-my-1.5 max-menu:-ml-1.5 max-menu:flex-nowrap max-menu:overflow-x-hidden max-menu:py-1.5 max-menu:pl-1.5";
const BLEED = "max-menu:-mr-4 max-menu:pr-4 md:max-menu:-mr-6 md:max-menu:pr-6";
const BAR = "block rounded-xs bg-line";

/** Esqueleto del directorio de personajes: mismas medidas que CharacterDirectory y CharacterCard. */
export function CharacterDirectorySkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal"
    >
      <span className="sr-only">Cargando personajes…</span>
      <div className="sky-orbits" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="mx-auto max-w-[1480px] px-4 pt-7 pb-14 motion-safe:animate-pulse md:px-6 md:pt-10 md:pb-[72px]"
      >
        <header className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pb-7 before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent">
          <div>
            <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5">
              <span className="block h-[calc(clamp(2rem,4.4vw,3.1rem)*1.05)] w-80 max-w-full rounded-xs bg-hull-2" />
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

        <div className="mt-7 grid grid-cols-1 gap-6 menu:grid-cols-[60px_minmax(0,1fr)] menu:gap-7">
          <div className="flex gap-2 max-menu:hidden menu:sticky menu:top-5 menu:z-20 menu:flex-col menu:items-center menu:gap-3.5 menu:self-start">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className="relative grid size-[52px] flex-none place-items-center">
                <span className="block size-[38px] rotate-45 border border-line-strong bg-hull" />
              </span>
            ))}
          </div>

          <section className="min-w-0">
            <div className="-mt-3 grid grid-cols-1 gap-2.5 border-b border-transparent pt-3 pb-[11px] max-menu:-mx-4 max-menu:px-4 menu:-mt-5 menu:pt-5 md:max-menu:-mx-6 md:max-menu:px-6">
              <div className="flex gap-2 overflow-x-hidden px-0.5 pt-0.5 pb-1 menu:hidden">
                {Array.from({ length: 10 }, (_, i) => (
                  <span
                    key={i}
                    className="block h-11 w-28 flex-none rounded-full border border-line bg-hull"
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 gap-3 max-menu:gap-2.5">
                <div className="flex items-center justify-between gap-x-4 max-menu:flex-nowrap menu:flex-wrap menu:gap-y-3">
                  <div className={`${CHIPS} max-menu:min-w-0 max-menu:flex-1`}>
                    {RARITY_CHIPS.map((width, i) => (
                      <span key={i} className={`${CHIP} ${width}`} />
                    ))}
                  </div>
                  <span className="block h-[34px] w-44 flex-none rounded-xs border border-line bg-hull max-md:w-32" />
                </div>
                <div className={`${CHIPS} ${BLEED}`}>
                  {ELEMENT_CHIPS.map((width, i) => (
                    <span key={i} className={`${CHIP} ${width}`} />
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-[22px] mb-4 flex h-[1.5em] items-center text-[13.5px]">
              <span className="block h-4 w-28 rounded-xs bg-hull-2" />
            </div>

            <ul className="grid grid-cols-2 gap-x-3 gap-y-3.5 md:grid-cols-[repeat(auto-fill,minmax(176px,1fr))] md:gap-x-[18px] md:gap-y-5">
              {Array.from({ length: 12 }, (_, i) => (
                <li key={i}>
                  <div className="relative block w-full">
                    <span
                      aria-hidden="true"
                      className="chamfer absolute inset-0 block bg-line-strong"
                    />
                    <span className="chamfer relative m-px block overflow-hidden bg-hull">
                      <span className="block aspect-[3/4] bg-hull-2" />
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
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

const CHIP = "block h-[34px] flex-none rounded-xs border border-line bg-hull";
const CHIPS =
  "flex flex-wrap gap-2 max-menu:-my-1.5 max-menu:-ml-1.5 max-menu:flex-nowrap max-menu:overflow-x-hidden max-menu:py-1.5 max-menu:pl-1.5 max-menu:-mr-4 max-menu:pr-4 md:max-menu:-mr-6 md:max-menu:pr-6";
const GROUP_CHIPS = ["w-20", "w-48", "w-36", "w-40", "w-28"];
const RARITY_CHIPS = ["w-20", "w-16", "w-14", "w-14", "w-14"];

/** Esqueleto del catálogo de materiales: mismas medidas que MaterialBrowser y MaterialCard. */
export function MaterialBrowserSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal"
    >
      <span className="sr-only">Cargando materiales…</span>
      <div className="sky-orbits" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="mx-auto max-w-[1480px] px-4 pt-7 pb-14 motion-safe:animate-pulse md:px-6 md:pt-10 md:pb-[72px]"
      >
        <header className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pb-7 before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent">
          <div>
            <span className="block h-[calc(clamp(2rem,4.4vw,3.1rem)*1.05)] w-72 max-w-full rounded-xs bg-hull-2" />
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

        <div className="mt-7 grid gap-2.5 pt-3 pb-[11px] menu:pt-5">
          <div className={CHIPS}>
            {GROUP_CHIPS.map((width, i) => (
              <span key={i} className={`${CHIP} ${width}`} />
            ))}
          </div>
          <div className={CHIPS}>
            {RARITY_CHIPS.map((width, i) => (
              <span key={i} className={`${CHIP} ${width}`} />
            ))}
          </div>
        </div>

        <div className="mt-[22px] mb-4 flex h-[1.5em] items-center">
          <span className="block h-4 w-28 rounded-xs bg-hull-2" />
        </div>

        <span className="mb-3 block h-7 w-56 rounded-xs bg-hull-2" />
        <ul className="grid grid-cols-2 gap-x-3 gap-y-3.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] md:gap-x-[18px] md:gap-y-5">
          {Array.from({ length: 12 }, (_, i) => (
            <li key={i} className="relative [--cut:12px]">
              <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
              <span className="chamfer relative m-px flex flex-col items-center gap-2 bg-hull px-3 pt-4 pb-3">
                <span className="block size-16 rounded-xs border border-line bg-hull-2" />
                <span className="block h-4 w-3/4 rounded-xs bg-line" />
                <span className="block h-3 w-8 rounded-xs bg-line" />
                <span className="block h-3 w-1/2 rounded-xs bg-line" />
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

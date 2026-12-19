import { CatalogSkeleton, PortraitCardSkeleton } from "../../../core/components/CatalogSkeleton";

/** Anchos fijos de los chips (render determinista). */
const RARITY_CHIPS = ["w-16", "w-14", "w-14", "w-14"];
const BONUS_CHIPS = ["w-24", "w-28", "w-20", "w-32", "w-24"];

const BAR = "block rounded-xs bg-line";
const SECTION = "border-t border-line px-[22px] py-[18px]";

/** Esqueleto del catálogo de conos de luz: mismas medidas que LightConeBrowser, LightConeCard y LightConeDetail. */
export function LightConeBrowserSkeleton() {
  return (
    <CatalogSkeleton
      label="Cargando conos de luz…"
      titleWidth="w-64"
      patch
      railCount={9}
      rows={[{ chips: RARITY_CHIPS, sort: true }, { chips: BONUS_CHIPS }]}
      card={<PortraitCardSkeleton aspect="3/3.7" />}
      detail={
        <div className="relative block">
          <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
          <div className="chamfer relative m-px block overflow-hidden bg-hull">
            <div className="relative aspect-[16/11] overflow-hidden bg-hull-2">
              <div className="absolute inset-x-0 bottom-0 px-[22px] pb-3.5">
                <span className={`${BAR} mb-1.5 h-4 w-24`} />
                <span className={`${BAR} h-[26px] w-3/4`} />
                <span className={`${BAR} mt-2 h-4 w-1/2`} />
              </div>
            </div>

            <div className={SECTION}>
              <span className={`${BAR} h-4 w-40`} />
              <div className="mt-4 grid gap-3.5">
                {Array.from({ length: 3 }, (_, i) => (
                  <div key={i} className="grid gap-y-1">
                    <span className={`${BAR} h-4 w-16`} />
                    <span className="block h-1 bg-white/8" />
                  </div>
                ))}
              </div>
            </div>

            <div className={SECTION}>
              <span className={`${BAR} h-4 w-28`} />
              <div className="mt-2.5 mb-3.5 -ml-0.5 flex gap-1.5">
                {Array.from({ length: 5 }, (_, i) => (
                  <span key={i} className="relative block size-[42px]">
                    <span className="absolute inset-2 rotate-45 border border-line-strong" />
                  </span>
                ))}
              </div>
              <span className={`${BAR} h-4 w-1/2`} />
              <span className={`${BAR} mt-3 h-3.5 w-full`} />
              <span className={`${BAR} mt-2 h-3.5 w-full`} />
              <span className={`${BAR} mt-2 h-3.5 w-2/3`} />
            </div>

            <div className={SECTION}>
              <span className={`${BAR} h-4 w-36`} />
              <div className="mt-2.5 grid gap-1">
                {Array.from({ length: 3 }, (_, i) => (
                  <div key={i} className="grid grid-cols-[36px_1fr_auto] items-center gap-3 py-[7px]">
                    <span className="block size-9 rounded-full border border-line-strong bg-hull-2" />
                    <span className={`${BAR} h-4 w-2/3`} />
                    <span className={`${BAR} h-3 w-16`} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      }
    />
  );
}

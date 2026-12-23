import { CatalogLayout } from "../../../core/components/CatalogLayout";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";

const TIERS = ["SS", "S", "A", "B", "C"];
/** Cantidad de retratos de relleno por fila (render determinista). */
const PORTRAITS = [6, 8, 10, 8, 5];

/** Esqueleto de la tier list: mismas medidas que TierListBrowser y TierGrid. Es un componente de servidor. */
export function TierListSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal"
    >
      <span className="sr-only">Cargando la tier list…</span>
      <CatalogLayout
        pending
        header={
          <header className={PAGE_HEADER_CLASS}>
            <div>
              <span className="block h-[calc(clamp(2rem,4.4vw,3.1rem)*1.05)] w-48 max-w-full rounded-xs bg-hull-2" />
              <div className="mt-3 w-[56ch] max-w-full">
                <div className="flex h-[1.5em] items-center">
                  <span className="block h-3.5 w-full rounded-xs bg-hull-2" />
                </div>
                <div className="flex h-[1.5em] items-center">
                  <span className="block h-3.5 w-3/4 rounded-xs bg-hull-2" />
                </div>
              </div>
            </div>
          </header>
        }
        rail={
          <div className="flex gap-2 max-menu:hidden menu:sticky menu:top-5 menu:z-20 menu:flex-col menu:items-center menu:gap-3.5 menu:self-start">
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="relative grid size-[52px] flex-none place-items-center">
                <span className="block size-[38px] rotate-45 border border-line-strong bg-hull" />
              </span>
            ))}
          </div>
        }
        filters={
          <div className="-mt-3 grid grid-cols-1 gap-2.5 border-b border-transparent pt-3 pb-[11px] max-menu:-mx-4 max-menu:px-4 menu:-mt-5 menu:pt-5 md:max-menu:-mx-6 md:max-menu:px-6">
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 3 }, (_, i) => (
                <span key={i} className="block h-11 rounded-xs border border-line bg-hull" />
              ))}
            </div>
            <span className="block h-11 w-24 rounded-xs border border-line bg-hull menu:hidden" />
            <div className="flex gap-2 overflow-x-hidden max-menu:hidden">
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} className="block h-[34px] w-20 flex-none rounded-xs border border-line bg-hull" />
              ))}
            </div>
          </div>
        }
        resultsBar={
          <div className="mt-[22px] mb-4 flex h-[1.5em] items-center text-[13.5px]">
            <span className="block h-4 w-28 rounded-xs bg-hull-2" />
          </div>
        }
      >
        <ol className="grid gap-2">
          {TIERS.map((tier, row) => (
            <li
              key={tier}
              className="grid min-w-0 grid-cols-[48px_minmax(0,1fr)] gap-2 sm:grid-cols-[64px_minmax(0,1fr)]"
            >
              <span className="chamfer block min-h-[92px] bg-hull-2 [--cut:10px]" />
              <div className="flex min-w-0 flex-wrap content-start gap-x-1.5 gap-y-2 overflow-hidden border border-line bg-hull/60 p-2">
                {Array.from({ length: PORTRAITS[row] }, (_, i) => (
                  <span key={i} className="block w-[60px] flex-none sm:w-[68px]">
                    <span className="block size-14 rounded-xs border border-line-strong bg-hull-2 sm:size-16" />
                    <span className="mt-1 block h-3 w-full rounded-xs bg-line" />
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </CatalogLayout>
    </div>
  );
}

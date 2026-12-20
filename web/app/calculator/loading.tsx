import { SkyOrbits } from "../core/components/SkyOrbits";
import { PAGE_HEADER_CLASS } from "../core/components/filters/PageHeader";

export default function CalculatorLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando calculadora de materiales"
      className="relative isolate min-h-screen overflow-x-clip"
    >
      <SkyOrbits />
      <div className="mx-auto max-w-[1480px] px-4 py-8 md:px-6 md:py-10">
        <div className={PAGE_HEADER_CLASS}>
          <div>
            <div className="h-11 w-72 animate-pulse rounded-xs bg-hull-2" />
            <div className="mt-3 h-5 w-96 max-w-full animate-pulse rounded-xs bg-hull" />
          </div>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xs border border-line bg-hull/60"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

import type { ReactNode } from "react";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { SkyOrbits } from "../../../core/components/SkyOrbits";

/** Pantalla centrada con un solo panel, común a las páginas de administración. */
export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    // overflow-clip: las órbitas miden más que la pantalla y añadirían scroll.
    <div className="relative isolate flex flex-1 flex-col overflow-clip">
      <SkyOrbits />
      <main className="mx-auto flex w-full max-w-md min-w-0 flex-1 flex-col justify-center px-4 py-8 sm:py-12">
        <div className="chamfer min-w-0 bg-hull p-5 sm:p-7">
          <header className={PAGE_HEADER_CLASS}>
            <h1 className="min-w-0 font-display text-[clamp(1.6rem,7vw,2.25rem)] leading-[1.1] font-semibold tracking-[-0.02em] break-words">
              {title}
            </h1>
          </header>
          <div className="mt-6 flex min-w-0 flex-col gap-5">{children}</div>
        </div>
      </main>
    </div>
  );
}

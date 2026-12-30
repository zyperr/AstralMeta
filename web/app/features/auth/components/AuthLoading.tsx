import { SkyOrbits } from "../../../core/components/SkyOrbits";

/** loading.tsx de las páginas de cuenta: esqueleto del formulario. */
export function AuthLoading({ label }: { label: string }) {
  return (
    <div className="relative isolate flex flex-1 flex-col overflow-clip" aria-busy="true">
      <SkyOrbits />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-10 sm:pt-16">
        <p className="sr-only" role="status">
          {label}
        </p>
        <div aria-hidden="true" className="skeleton-shimmer relative h-10 w-3/4 overflow-hidden rounded-xs bg-hull" />
        <div aria-hidden="true" className="skeleton-shimmer relative h-5 w-full overflow-hidden rounded-xs bg-hull" />
        {[0, 1, 2].map((index) => (
          <div key={index} aria-hidden="true" className="skeleton-shimmer relative h-12 w-full overflow-hidden rounded-xs bg-hull" />
        ))}
        <div aria-hidden="true" className="skeleton-shimmer relative h-12 w-full overflow-hidden rounded-xs bg-hull-2" />
      </main>
    </div>
  );
}

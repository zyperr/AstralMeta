/** Reserva el sitio de "Equipos y sinergias" mientras se pide (se usa como fallback de Suspense). */
export function CharacterTeamsSkeleton() {
  return (
    <section className="mt-10" aria-hidden="true">
      <div className="motion-safe:animate-pulse">
        <span className="block h-8 w-56 rounded-xs bg-hull-2" />
        <span className="mt-5 block h-4 w-72 max-w-full rounded-xs bg-hull-2" />
        <span className="mt-6 block h-11 w-full max-w-md rounded-xs bg-hull-2" />
        <span className="mt-6 block h-28 w-full rounded-xs bg-hull" />
      </div>
    </section>
  );
}

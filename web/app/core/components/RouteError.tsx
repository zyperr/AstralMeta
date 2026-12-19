"use client";

import { FOCUS_RING } from "../utils/ui";

/** Pantalla de error de una ruta (error.tsx): mensaje, pista sobre API_URL y botón para reintentar. */
export function RouteError({ title, reset }: { title: string; reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div className="max-w-md">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <p className="mt-3 text-soft">
          El servidor de datos no respondió. Revisa que el backend esté corriendo y que
          <code className="mx-1 rounded-xs border border-line bg-hull-2 px-1.5 py-0.5 font-mono text-sm text-ivory">
            API_URL
          </code>
          apunte a él.
        </p>
        <button
          type="button"
          onClick={reset}
          className={`mt-6 inline-flex h-10 cursor-pointer items-center rounded-xs border border-brass bg-brass px-4 text-sm font-semibold text-void transition-colors hover:border-ivory hover:bg-ivory ${FOCUS_RING}`}
        >
          Reintentar
        </button>
      </div>
    </main>
  );
}

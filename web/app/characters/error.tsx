"use client";

export default function CharactersError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-900 px-6 text-center text-slate-50">
      <div className="max-w-md">
        <h1 className="text-2xl font-bold">No se pudieron cargar los personajes</h1>
        <p className="mt-3 text-slate-300">
          El servidor de datos no respondió. Revisá que el backend esté corriendo y que
          <code className="mx-1 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-sm">API_URL</code>
          apunte a él.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 h-10 cursor-pointer rounded-lg bg-sky-400 px-4 text-sm font-semibold text-slate-900 hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
        >
          Reintentar
        </button>
      </div>
    </main>
  );
}

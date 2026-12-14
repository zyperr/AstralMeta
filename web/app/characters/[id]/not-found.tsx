import Link from "next/link";

export default function CharacterNotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-900 px-6 text-center text-slate-50">
      <div className="max-w-md">
        <h1 className="text-2xl font-bold">Personaje no encontrado</h1>
        <p className="mt-3 text-slate-300">
          No existe un personaje con ese identificador. Puede que el enlace esté mal escrito.
        </p>
        <Link
          href="/characters"
          className="mt-6 inline-flex h-10 items-center rounded-lg bg-sky-400 px-4 text-sm font-semibold text-slate-900 hover:bg-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
        >
          Ver el directorio
        </Link>
      </div>
    </main>
  );
}

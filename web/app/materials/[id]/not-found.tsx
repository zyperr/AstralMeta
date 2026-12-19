import Link from "next/link";
import { ROUTES } from "../../core/utils/routes";
import { FOCUS_RING } from "../../core/utils/ui";

export default function MaterialNotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div className="max-w-md">
        <h1 className="font-display text-2xl font-bold">Material no encontrado</h1>
        <p className="mt-3 text-soft">
          No existe un material de progresión con ese identificador. Puede que el enlace esté mal
          escrito.
        </p>
        <Link
          href={ROUTES.materials}
          className={`mt-6 inline-flex h-10 items-center rounded-xs border border-brass bg-brass px-4 text-sm font-semibold text-void transition-colors hover:border-ivory hover:bg-ivory ${FOCUS_RING}`}
        >
          Ver los materiales
        </Link>
      </div>
    </main>
  );
}

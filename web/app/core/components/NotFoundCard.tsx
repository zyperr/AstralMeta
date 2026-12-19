import Link from "next/link";
import { FOCUS_RING } from "../utils/ui";

interface NotFoundCardProps {
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}

/** Pantalla de "no encontrado" de una ruta de detalle (not-found.tsx) con un enlace de vuelta. */
export function NotFoundCard({ title, description, href, linkLabel }: NotFoundCardProps) {
  return (
    <main className="grid min-h-screen place-items-center px-6 text-center">
      <div className="max-w-md">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <p className="mt-3 text-soft">{description}</p>
        <Link
          href={href}
          className={`mt-6 inline-flex h-10 items-center rounded-xs border border-brass bg-brass px-4 text-sm font-semibold text-void transition-colors hover:border-ivory hover:bg-ivory ${FOCUS_RING}`}
        >
          {linkLabel}
        </Link>
      </div>
    </main>
  );
}

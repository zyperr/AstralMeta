import type { Metadata } from "next";
import Link from "next/link";
import { SkyOrbits } from "./core/components/SkyOrbits";
import { FOCUS_RING } from "./core/utils/ui";

export const metadata: Metadata = {
  title: "AstralMeta | Builds y datos de Honkai: Star Rail",
  description:
    "Consulta personajes y conos de luz de Honkai: Star Rail con sus estadísticas base y efectos. Busca cualquiera con Ctrl K.",
};

const SECTIONS = [
  {
    href: "/characters",
    title: "Personajes",
    description: "Explora el directorio y filtra por elemento, vía y rareza.",
  },
  {
    href: "/light-cones",
    title: "Conos de luz",
    description: "Compara el efecto pasivo por superposición y las estadísticas base.",
  },
] as const;

const KBD =
  "rounded-xs border border-line px-1.5 py-0.5 font-mono text-[0.8em] leading-none text-ivory";

export default function Home() {
  return (
    <main className="relative isolate flex-1 overflow-x-clip">
      <SkyOrbits />
      <div className="mx-auto max-w-[1480px] px-4 pt-14 pb-20 md:px-6 md:pt-24">
        <div className="relative pb-8 before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent">
          <h1 className="font-display text-[clamp(2.4rem,6vw,4rem)] leading-[1.05] font-bold tracking-[-0.02em]">
            AstralMeta
          </h1>
          <p className="mt-3 max-w-[56ch] text-lg text-soft">
            Builds, tier lists y datos de Honkai: Star Rail.
          </p>
          <p className="mt-4 max-w-[56ch] text-mute">
            Pulsa <kbd className={KBD}>Ctrl</kbd> <kbd className={KBD}>K</kbd> (
            <kbd className={KBD}>⌘</kbd> <kbd className={KBD}>K</kbd> en Mac) para
            buscar cualquier personaje o cono de luz.
          </p>
        </div>

        <ul className="mt-10 grid gap-4 sm:grid-cols-2 md:gap-5">
          {SECTIONS.map(({ href, title, description }) => (
            <li key={href}>
              <Link
                href={href}
                className={`group chamfer block bg-line-strong p-px [--cut:18px] hover:bg-brass ${FOCUS_RING}`}
              >
                <span className="chamfer block bg-hull p-6 [--cut:17.4px] group-hover:bg-hull-2">
                  <span className="block font-display text-2xl font-semibold">
                    {title}
                  </span>
                  <span className="mt-2 block text-mute">{description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

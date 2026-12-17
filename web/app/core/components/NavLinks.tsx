"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FOCUS_RING } from "../utils/ui";

const LINKS = [
  { href: "/characters", label: "Personajes" },
  { href: "/light-cones", label: "Conos de luz" },
] as const;

/** Enlaces principales; el activo incluye las subrutas (p. ej. /characters/1102). */
export function NavLinks() {
  const pathname = usePathname();

  return (
    <ul className="flex h-full items-stretch gap-4 sm:gap-6">
      {LINKS.map(({ href, label }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href} className="flex">
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex items-center text-[13px] font-medium whitespace-nowrap sm:text-sm ${
                active
                  ? "text-ivory after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brass"
                  : "text-mute hover:text-ivory"
              } ${FOCUS_RING}`}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ROUTES } from "../utils/routes";
import { FOCUS_RING } from "../utils/ui";

interface BottomNavProps {
  /** Botón del buscador global inyectado desde el layout para no acoplar core a search. */
  searchAction?: ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: ReactNode;
}

const ITEMS: readonly NavItem[] = [
  {
    href: ROUTES.characters,
    label: "Personajes",
    icon: (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5 fill-none stroke-current stroke-[1.75]"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 19.5c1.3-3.4 3.9-5 7-5s5.7 1.6 7 5" />
      </svg>
    ),
  },
  {
    href: ROUTES.lightCones,
    label: "Conos",
    icon: (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5 fill-none stroke-current stroke-[1.75]"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3l6.5 6.5L12 21 5.5 9.5 12 3z" />
        <path d="M12 3v18" />
      </svg>
    ),
  },
  {
    href: ROUTES.materials,
    label: "Materiales",
    icon: (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5 fill-none stroke-current stroke-[1.75]"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 3l7.5 4.2v9.6L12 21l-7.5-4.2V7.2L12 3z" />
        <path d="M12 12l7.5-4.8M12 12v9M12 12L4.5 7.2" />
      </svg>
    ),
  },
  {
    href: ROUTES.calculator,
    label: "Calculadora",
    icon: (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-5 fill-none stroke-current stroke-[1.75]"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="5" y="3.5" width="14" height="17" rx="1.5" />
        <path d="M8.5 7.5h7M9 12h.01M12 12h.01M15 12h.01M9 15.5h.01M12 15.5h.01M15 15.5h.01" />
      </svg>
    ),
  },
];

/**
 * Barra de navegación inferior fija para móvil (US-09). Se oculta desde `sm` donde la barra
 * superior ya muestra todas las secciones y el buscador con comodidad.
 */
export function BottomNav({ searchAction }: BottomNavProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación rápida móvil"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-void/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      <ul className="grid grid-cols-5 items-stretch">
        {ITEMS.map(({ href, label, icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="flex">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-brass before:absolute before:inset-x-3 before:top-0 before:h-0.5 before:bg-brass"
                    : "text-mute hover:text-ivory"
                } ${FOCUS_RING}`}
              >
                {icon}
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          );
        })}
        {searchAction && <li className="flex">{searchAction}</li>}
      </ul>
    </nav>
  );
}

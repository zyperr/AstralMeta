"use client";

import { usePathname } from "next/navigation";
import { SITE_SECTIONS } from "../utils/routes";
import { FOCUS_RING } from "../utils/ui";
import { GuardedLink } from "./UnsavedChanges";

/** Enlaces principales; el activo incluye las subrutas (p. ej. /characters/1102). */
export function NavLinks() {
  const pathname = usePathname();

  return (
    <ul className="flex h-full items-stretch gap-4 sm:gap-5 xl:gap-6">
      {SITE_SECTIONS.map(({ href, label }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href} className="flex">
            <GuardedLink
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex items-center text-[13px] font-medium whitespace-nowrap sm:text-sm ${
                active
                  ? "text-ivory after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brass"
                  : "text-mute hover:text-ivory"
              } ${FOCUS_RING}`}
            >
              {label}
            </GuardedLink>
          </li>
        );
      })}
    </ul>
  );
}

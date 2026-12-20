"use client";

import { FOCUS_RING } from "../../../core/utils/ui";
import { useSearch } from "./SearchContext";

export function SearchNavButton() {
  const { open, prefetch } = useSearch();

  return (
    <button
      type="button"
      onClick={open}
      onPointerEnter={prefetch}
      onFocus={prefetch}
      aria-label="Abrir buscador"
      aria-haspopup="dialog"
      className={`flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium text-mute transition-colors hover:text-ivory ${FOCUS_RING}`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        strokeLinecap="round"
        className="size-5 fill-none stroke-current stroke-[1.75]"
      >
        <circle cx="11" cy="11" r="6" />
        <path d="M15.8 15.8l4.2 4.2" />
      </svg>
      <span>Buscar</span>
    </button>
  );
}

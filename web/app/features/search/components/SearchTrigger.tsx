"use client";

import { useSyncExternalStore } from "react";
import { FOCUS_RING } from "../../../core/utils/ui";
import { useSearch } from "./SearchContext";

const subscribe = () => () => {};

function detectMac(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const platform = nav.userAgentData?.platform ?? navigator.platform ?? "";
  return /mac|iphone|ipad|ipod/i.test(platform);
}

/** El servidor y la hidratación asumen Ctrl; tras montar se corrige en Mac sin desajuste. */
function useIsMac(): boolean {
  return useSyncExternalStore(subscribe, detectMac, () => false);
}

export function SearchTrigger() {
  const { open, prefetch } = useSearch();
  const isMac = useIsMac();

  return (
    <button
      type="button"
      onClick={open}
      onPointerEnter={prefetch}
      onFocus={prefetch}
      aria-label="Buscar personajes, conos de luz y materiales"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+K Meta+K"
      className={`flex size-11 shrink-0 sm:h-10 items-center justify-center gap-2.5 rounded-xs border border-line bg-hull/85 text-sm text-mute hover:border-line-strong hover:text-ivory sm:w-64 sm:justify-start sm:px-3 lg:w-72 ${FOCUS_RING}`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        strokeLinecap="round"
        className="size-[18px] shrink-0 fill-none stroke-current stroke-[1.8]"
      >
        <circle cx="11" cy="11" r="6.5" />
        <path d="M16 16l4.5 4.5" />
      </svg>
      <span className="hidden flex-1 text-left sm:block">Buscar…</span>
      <kbd className="hidden rounded-xs border border-line px-1.5 py-0.5 font-mono text-[11px] leading-none text-mute sm:block">
        {isMac ? "⌘ K" : "Ctrl K"}
      </kbd>
    </button>
  );
}

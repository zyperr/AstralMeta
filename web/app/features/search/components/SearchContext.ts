"use client";

import { createContext, useContext } from "react";
import type { SearchEntry } from "../interfaces/search.interface";

export type SearchStatus = "idle" | "loading" | "ready" | "error";

export interface SearchContextValue {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  /** Empieza a cargar el índice si todavía no se pidió. */
  prefetch: () => void;
  /** Vuelve a pedir el índice tras un error. */
  retry: () => void;
  entries: SearchEntry[];
  status: SearchStatus;
}

export const SearchContext = createContext<SearchContextValue | null>(null);

export function useSearch(): SearchContextValue {
  const ctx = useContext(SearchContext);
  if (!ctx) {
    throw new Error("useSearch debe usarse dentro de <SearchProvider>.");
  }
  return ctx;
}

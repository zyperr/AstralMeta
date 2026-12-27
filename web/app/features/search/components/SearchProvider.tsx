"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { useIsPanel } from "../../../core/hooks/useIsPanel";
import type { SearchEntry } from "../interfaces/search.interface";
import { loadSearchIndex } from "../services/search.service";
import {
  SearchContext,
  type SearchContextValue,
  type SearchStatus,
} from "./SearchContext";
import { SearchDialog } from "./SearchDialog";

/** Espera antes de precargar el índice si el navegador no tiene requestIdleCallback. */
const IDLE_FALLBACK_MS = 1500;

export function SearchProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [entries, setEntries] = useState<SearchEntry[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const requested = useRef(false);
  // El panel de administración no tiene buscador global.
  const isPanel = useIsPanel();

  const prefetch = useCallback(() => {
    if (requested.current) return;
    requested.current = true;
    setStatus("loading");
    loadSearchIndex().then(
      (loaded) => {
        setEntries(loaded);
        setStatus("ready");
      },
      () => {
        requested.current = false;
        setStatus("error");
      },
    );
  }, []);

  const retry = useCallback(() => {
    requested.current = false;
    prefetch();
  }, [prefetch]);

  const open = useCallback(() => {
    prefetch();
    setIsOpen(true);
  }, [prefetch]);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => {
    prefetch();
    setIsOpen((current) => !current);
  }, [prefetch]);

  // Un solo atajo global: Ctrl+K (o Cmd+K en Mac), incluso con el foco en un campo de texto.
  useEffect(() => {
    if (isPanel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isPanel, toggle]);

  // Precarga el índice cuando el navegador está libre, para que el primer Ctrl+K ya tenga datos.
  useEffect(() => {
    if (isPanel) return;
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(prefetch);
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(prefetch, IDLE_FALLBACK_MS);
    return () => window.clearTimeout(id);
  }, [isPanel, prefetch]);

  // Cierra el buscador al cambiar de ruta (ajuste de estado durante el render, sin efecto).
  const pathname = usePathname();
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setIsOpen(false);
  }
  if (isPanel && isOpen) setIsOpen(false);

  const value = useMemo<SearchContextValue>(
    () => ({ isOpen, open, close, toggle, prefetch, retry, entries, status }),
    [isOpen, open, close, toggle, prefetch, retry, entries, status],
  );

  return (
    <SearchContext.Provider value={value}>
      {children}
      {!isPanel && <SearchDialog />}
    </SearchContext.Provider>
  );
}

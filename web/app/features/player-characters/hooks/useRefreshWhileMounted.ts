"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useTransition } from "react";

/**
 * Vuelve a pedir los datos de la página después de una acción, solo si la persona sigue en ella. Lo hace
 * el cliente y no la Server Action: un `refresh()` del servidor mientras el cliente navega corta el
 * stream y deja ver error.tsx un instante (L34 de la US-24).
 */
export function useRefreshWhileMounted(): { refresh: () => void; refreshing: boolean } {
  const router = useRouter();
  const mounted = useRef(true);
  const [refreshing, startTransition] = useTransition();

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(() => {
    if (mounted.current) startTransition(() => router.refresh());
  }, [router]);

  return { refresh, refreshing };
}

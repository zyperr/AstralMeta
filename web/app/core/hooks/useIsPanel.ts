"use client";

import { useSelectedLayoutSegments } from "next/navigation";

/** True en las rutas del grupo `admin/(panel)`. Solo vale llamado bajo el layout raíz. */
export function useIsPanel(): boolean {
  return useSelectedLayoutSegments().includes("(panel)");
}

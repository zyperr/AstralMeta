"use client";

import type { ReactNode } from "react";
import { useVirtualKeyboardOpen } from "../hooks/useVirtualKeyboardOpen";

/**
 * Barra de la acción principal (L22): en móvil queda fija abajo, al alcance del pulgar; con el
 * teclado abierto pasa al final del formulario para no tapar el campo con foco. Desde `sm`, siempre
 * al final del formulario. Va dentro del <form> para que el botón lo envíe.
 */
export function ActionDock({ children }: { children: ReactNode }) {
  const keyboardOpen = useVirtualKeyboardOpen();

  return (
    <div
      className={`flex flex-col gap-5 ${
        keyboardOpen
          ? "pt-1"
          : "fixed inset-x-0 bottom-0 z-40 border-t border-line-strong bg-hull px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0 sm:pt-1"
      }`}
    >
      {children}
    </div>
  );
}

"use client";

import { type CSSProperties, type ReactNode, type RefObject, useEffect, useRef } from "react";

interface ModalDialogProps {
  open: boolean;
  /** Escape, tocar afuera, o el navegador cerró el diálogo. */
  onClose: () => void;
  /** `alertdialog` para una confirmación que interrumpe. */
  role?: "dialog" | "alertdialog";
  labelledBy: string;
  describedBy?: string;
  /**
   * `center`: tarjeta centrada. `sheet`: hoja que sale desde abajo. `wide`: ventana grande de tamaño fijo
   * (alto completo y sin bordes en móvil), para un diálogo que no debe cambiar de tamaño mientras se usa.
   */
  variant: "center" | "sheet" | "wide";
  /** Elemento que recibe el foco al abrir; por defecto el primero del diálogo. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /**
   * Elemento al que vuelve el foco al cerrar. Hace falta cuando quien abrió el diálogo ya no existe
   * (un ítem de un menú que se cerró); si falta, el navegador devuelve el foco a quien lo tenía.
   */
  restoreFocusRef?: RefObject<HTMLElement | null>;
  className?: string;
  /** Estilo en línea del `<dialog>`, para lo que cambia en vivo (p. ej. subirlo sobre el teclado en pantalla). */
  style?: CSSProperties;
  children: ReactNode;
}

const VARIANT: Record<ModalDialogProps["variant"], string> = {
  center:
    // En móvil sale pegada abajo, al alcance del pulgar; desde `sm`, centrada.
    "m-0 mt-auto max-h-[min(760px,calc(100dvh-24px))] w-full max-w-none border border-line-strong bg-hull-2 sm:m-auto sm:w-[min(560px,calc(100vw-24px))]",
  // 65 % del alto de la pantalla (L17): proporcional, no fija. Va pegada abajo y sin márgenes.
  sheet:
    "sheet-in m-0 mt-auto h-[65dvh] max-h-none w-full max-w-none border-t border-brass bg-hull shadow-[0_-14px_24px_rgb(10_12_26/0.7)]",
  // Alto completo en móvil; desde 701 px, una ventana centrada de 1120 × 760 px como máximo.
  wide: "m-0 h-dvh max-h-none w-full max-w-none overflow-hidden overscroll-contain border-0 bg-hull min-[701px]:m-auto min-[701px]:h-[min(760px,calc(100dvh-48px))] min-[701px]:w-[min(1120px,calc(100vw-48px))] min-[701px]:border min-[701px]:border-line-strong",
};

/**
 * Diálogo modal sobre `<dialog>`: con `showModal()` el resto de la página queda inerte, el foco queda
 * atrapado, Escape lo cierra y el navegador lo devuelve a quien lo abrió. El scroll del fondo lo
 * bloquea globals.css (`html:has(dialog[open]:modal)`). Se cierra también tocando el fondo: el toque
 * debe empezar y terminar ahí, para que seleccionar texto y soltar afuera no lo cierre.
 */
export function ModalDialog({
  open,
  onClose,
  role = "dialog",
  labelledBy,
  describedBy,
  variant,
  initialFocusRef,
  restoreFocusRef,
  className = "",
  style,
  children,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOnBackdrop = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    if (!dialog.open) dialog.showModal();
    initialFocusRef?.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      // Después de cerrar, para ganarle al foco que devuelve el navegador. Se lee ahora y no al abrir:
      // con las flechas de la hoja el elemento al que hay que volver puede ser otro que el del inicio.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      restoreFocusRef?.current?.focus();
    };
  }, [open, initialFocusRef, restoreFocusRef]);

  return (
    <dialog
      ref={ref}
      role={role}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(event) => {
        event.preventDefault();
        onCloseRef.current();
      }}
      // El navegador puede cerrarlo sin pasar por Escape (p. ej. un form method=dialog).
      // El evento llega tarde: si ya se volvió a abrir (StrictMode monta dos veces un diálogo que nace
      // abierto), ese cierre es viejo y no cuenta.
      onClose={(event) => {
        if (open && !event.currentTarget.open) onCloseRef.current();
      }}
      onPointerDown={(event) => {
        pressedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedOnBackdrop.current) onCloseRef.current();
        pressedOnBackdrop.current = false;
      }}
      className={`${VARIANT[variant]} p-0 text-ivory backdrop:bg-void/70 ${
        variant === "center" ? "" : "open:flex open:flex-col"
      } ${className}`}
      style={style}
    >
      {children}
    </dialog>
  );
}

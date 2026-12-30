import Link from "next/link";
import type { ReactNode } from "react";
import { SkyOrbits } from "../../../core/components/SkyOrbits";
import { FOCUS_RING } from "../../../core/utils/ui";
import { ChevronIcon } from "./AuthIcons";

export interface StepBack {
  label: string;
  /** Enlace; si falta, botón con `onClick` (volver al paso anterior sin perder lo escrito). */
  href?: string;
  onClick?: () => void;
}

interface StepBarProps {
  back?: StepBack;
  /** Paso actual y total; sin él no se dibuja el progreso. */
  step?: { current: number; total: number; label?: string };
  children?: ReactNode;
}

const BACK_CLASS = `inline-flex min-h-12 items-center gap-1 text-sm font-semibold text-brass hover:text-ivory ${FOCUS_RING}`;

/** Barra superior de los flujos: "Volver" y el progreso. Reemplaza en móvil la fila de navegación. */
export function StepBar({ back, step, children }: StepBarProps) {
  return (
    <div className="flex min-h-12 items-center gap-3 border-b border-line px-4 font-mono text-[13px] text-mute sm:px-6">
      {back?.href ? (
        <Link href={back.href} className={BACK_CLASS}>
          <ChevronIcon direction="left" className="size-3.5" />
          {back.label}
        </Link>
      ) : back ? (
        <button type="button" onClick={back.onClick} className={BACK_CLASS}>
          <ChevronIcon direction="left" className="size-3.5" />
          {back.label}
        </button>
      ) : null}
      {children}
      {step && (
        <>
          <span aria-hidden="true" className="relative h-[3px] flex-1 bg-line">
            <span
              className="absolute inset-y-0 left-0 bg-brass"
              style={{ width: `${(step.current / step.total) * 100}%` }}
            />
          </span>
          <span>
            <span className="sr-only">Paso </span>
            {step.label ?? `${step.current} / ${step.total}`}
          </span>
        </>
      )}
    </div>
  );
}

/**
 * Pantalla completa de un flujo de cuenta (registro, recuperar, nombre de usuario): órbitas, columna
 * centrada y espacio abajo para la barra de acción fija en móvil.
 */
export function AuthScreen({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  return (
    <div className="relative isolate flex flex-1 flex-col overflow-clip">
      <SkyOrbits />
      {bar}
      <main className="mx-auto w-full max-w-md min-w-0 flex-1 px-4 pt-6 pb-44 sm:px-0 sm:pt-12 sm:pb-16">
        {children}
      </main>
    </div>
  );
}

/** Bajada del título del paso. */
export function StepIntro({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-[15px] leading-normal text-soft">{children}</p>;
}

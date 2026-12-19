import type { ReactNode } from "react";

/** Clases del `<header>`; el esqueleto de los catálogos las reutiliza para no desincronizarse. */
export const PAGE_HEADER_CLASS =
  "relative flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pb-7 before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";

interface PageHeaderProps {
  title: string;
  /** Número de parche; si falta, no se muestra la insignia. */
  patch?: string;
  description: ReactNode;
  /** Zona derecha del encabezado (p. ej. el buscador). */
  children?: ReactNode;
}

export function PageHeader({ title, patch, description, children }: PageHeaderProps) {
  return (
    <header className={PAGE_HEADER_CLASS}>
      <div>
        <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2.5">
          <h1 className="font-display text-[clamp(2rem,4.4vw,3.1rem)] leading-[1.05] font-semibold tracking-[-0.02em]">
            {title}
          </h1>
          {patch && (
            <span className="slant border border-line-strong px-3.5 py-1.5 font-display text-[13px] font-semibold text-brass">
              Parche {patch}
            </span>
          )}
        </div>
        <p className="mt-3 max-w-[56ch] text-mute">{description}</p>
      </div>
      {children && <div className="min-w-0 flex-[0_1_380px]">{children}</div>}
    </header>
  );
}

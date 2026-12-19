import type { ComponentProps } from "react";

/**
 * Tamaños de la grilla. Las clases van como literales completos (no concatenadas)
 * para que Tailwind las detecte al escanear el código.
 */
const SIZE_CLASS = {
  md: "grid grid-cols-2 gap-x-3 gap-y-3.5 md:grid-cols-[repeat(auto-fill,minmax(176px,1fr))] md:gap-x-[18px] md:gap-y-5",
  sm: "grid grid-cols-2 gap-x-3 gap-y-3.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] md:gap-x-[18px] md:gap-y-5",
} as const;

interface CardGridProps extends ComponentProps<"ul"> {
  /** "md": cartas de personajes y conos (176px mínimo). "sm": cartas más angostas, como los materiales (150px). */
  size?: keyof typeof SIZE_CLASS;
}

/** Grilla de tarjetas de los catálogos y de sus esqueletos de carga. */
export function CardGrid({ size = "md", className, children, ...rest }: CardGridProps) {
  return (
    <ul className={[SIZE_CLASS[size], className].filter(Boolean).join(" ")} {...rest}>
      {children}
    </ul>
  );
}

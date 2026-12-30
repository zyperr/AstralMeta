import Image from "next/image";
import { DiamondIcon } from "./GameIcons";

interface CatalogImageProps {
  /** URL del repositorio de recursos; null si no hay imagen. */
  src: string | null;
  /** Lado en píxeles. */
  size: number;
  className?: string;
  /** Imagen con significado propio; si falta, es decorativa (el texto de al lado dice lo mismo). */
  alt?: string;
}

/** Ícono cuadrado del catálogo. Sin imagen deja un cuadro punteado: nunca se inventa una. */
export function CatalogImage({ src, size, className = "", alt = "" }: CatalogImageProps) {
  if (!src) {
    return (
      <span
        aria-hidden={alt === "" ? true : undefined}
        role={alt === "" ? undefined : "img"}
        aria-label={alt === "" ? undefined : alt}
        style={{ width: size, height: size }}
        className={`grid shrink-0 place-items-center border border-dashed border-line-strong bg-hull-2 text-faint ${className}`}
      >
        <DiamondIcon className="size-1/3" />
      </span>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={size}
      height={size}
      sizes={`${size}px`}
      className={`shrink-0 bg-hull-2 object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

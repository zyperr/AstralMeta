"use client";

import Image from "next/image";
import { useEffect } from "react";
import { useImageLoaded } from "../../../core/hooks/useImageLoaded";

interface LightConeImageProps {
  src: string;
  /** Color oscuro de la vía: fondo del placeholder mientras carga. */
  deepColor: string;
  className?: string;
  /** Atributo `sizes` de next/image: ancho real con el que se muestra la imagen. */
  sizes: string;
  /** Las primeras tarjetas visibles se cargan con prioridad (LCP). */
  priority?: boolean;
  /** Se llama una vez que la imagen cargó. */
  onLoaded?: () => void;
}

/**
 * Imagen del cono con placeholder animado y aparición con fade.
 * El placeholder es `absolute inset-0`: el contenedor debe ser `relative`.
 */
export function LightConeImage({
  src,
  deepColor,
  className,
  sizes,
  priority = false,
  onLoaded,
}: LightConeImageProps) {
  const { loaded, checkCached, onLoad, onError } = useImageLoaded(src);

  useEffect(() => {
    if (loaded) onLoaded?.();
  }, [loaded, onLoaded]);

  return (
    <>
      {!loaded && (
        <span
          aria-hidden="true"
          className="skeleton-shimmer absolute inset-0 block"
          style={{ backgroundColor: deepColor }}
        />
      )}
      {/* El estilo inline gana a cualquier opacity-* que llegue por className. Las de prioridad (LCP) no se ocultan: se pintan apenas llegan. */}
      <Image
        ref={checkCached}
        onLoad={onLoad}
        onError={onError}
        src={src}
        alt=""
        fill
        sizes={sizes}
        priority={priority}
        className={`${className ?? ""} transition-opacity duration-300`}
        style={loaded || priority ? undefined : { opacity: 0 }}
      />
    </>
  );
}

"use client";

import { useEffect } from "react";
import { useImageLoaded } from "../../../core/hooks/useImageLoaded";

interface LightConeImageProps {
  src: string;
  /** Color oscuro de la vía: fondo del placeholder mientras carga. */
  deepColor: string;
  className?: string;
  /** Se llama una vez que la imagen cargó. */
  onLoaded?: () => void;
}

/**
 * Imagen del cono con placeholder animado y aparición con fade.
 * El placeholder es `absolute inset-0`: el contenedor debe ser `relative`.
 */
export function LightConeImage({ src, deepColor, className, onLoaded }: LightConeImageProps) {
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
      {/* El estilo inline gana a cualquier opacity-* que llegue por className. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={checkCached}
        onLoad={onLoad}
        onError={onError}
        src={src}
        alt=""
        loading="lazy"
        className={`${className ?? ""} transition-opacity duration-300`}
        style={loaded ? undefined : { opacity: 0 }}
      />
    </>
  );
}

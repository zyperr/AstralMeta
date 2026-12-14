"use client";

import Image from "next/image";
import { useImageLoaded } from "../../../core/hooks/useImageLoaded";

interface CharacterPortraitProps {
  src: string;
  alt: string;
}

/**
 * Retrato grande del personaje con placeholder animado y aparición con fade.
 * El contenedor debe ser `relative` y tener tamaño (la imagen usa `fill`).
 */
export function CharacterPortrait({ src, alt }: CharacterPortraitProps) {
  const { loaded, checkCached, onLoad, onError } = useImageLoaded(src);

  return (
    <>
      {!loaded && (
        <span aria-hidden="true" className="skeleton-shimmer absolute inset-0 block rounded-xl" />
      )}
      <Image
        ref={checkCached}
        onLoad={onLoad}
        onError={onError}
        src={src}
        alt={alt}
        fill
        priority
        sizes="(min-width: 768px) 40vw, (min-width: 384px) 384px, 100vw"
        className="object-contain object-top"
      />
    </>
  );
}

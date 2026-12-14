import { useCallback, useState } from "react";

/**
 * Detecta cuándo una imagen terminó de cargar, para mostrar un placeholder mientras tanto.
 * Uso: `const { loaded, checkCached, onLoad, onError } = useImageLoaded(src)` y en la imagen
 * `ref={checkCached} onLoad={onLoad} onError={onError}`. Se desestructura (no se usa `img.x`)
 * porque la regla react-hooks/refs marca como error el acceso a propiedades de un objeto
 * que contiene un ref callback.
 */
export function useImageLoaded(src: string | undefined) {
  // Guarda QUÉ src terminó de cargar (no un booleano): si el mismo componente recibe otra
  // imagen sin desmontarse (p. ej. el panel de detalle cambia de cono), vuelve el placeholder.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);

  // También se marca en error, para que el placeholder no quede animado para siempre.
  const markLoaded = useCallback(() => setLoadedSrc(src ?? null), [src]);

  // Si la imagen ya estaba en caché y completó antes de hidratar, onLoad no se dispara:
  // el ref la revisa al montarse.
  const checkCached = useCallback(
    (img: HTMLImageElement | null) => {
      if (img?.complete && img.naturalWidth > 0) setLoadedSrc(src ?? null);
    },
    [src],
  );

  return {
    loaded: src !== undefined && loadedSrc === src,
    checkCached,
    onLoad: markLoaded,
    onError: markLoaded,
  };
}

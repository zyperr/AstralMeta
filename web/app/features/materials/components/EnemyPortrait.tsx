"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

interface EnemyPortraitProps {
  icon: string | null;
  name: string;
  /** Lado en px (cuadrado). */
  size?: number;
}

/**
 * Imagen del enemigo. Normalmente viene de Cloudinary (subida en el sync desde el repo
 * mixuanda/MHYwiki) y, de respaldo, de la wiki de Fandom. Esa CDN puede rechazar al navegador
 * (403, política de origen cruzado) y, con loading="lazy", la imagen bloqueada puede no disparar
 * nunca load ni error. Por eso el recuadro con la inicial del nombre se dibuja siempre de fondo y la imagen
 * va encima, invisible (opacity-0) hasta que carga de verdad (onLoad o ya completa al montar).
 * Si el fallo se detecta (onError o al montar), la imagen se desmonta.
 */
export function EnemyPortrait({ icon, name, size = 56 }: EnemyPortraitProps) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // La carga o el error pudieron ocurrir antes de que React enganchara onLoad/onError (SSR).
  useEffect(() => {
    const img = ref.current;
    if (!img?.complete) return;
    if (img.naturalWidth === 0) setFailed(true);
    else setLoaded(true);
  }, []);

  return (
    <span
      style={{ width: size, height: size, "--cut": "10px" } as CSSProperties}
      className="chamfer relative grid flex-none place-items-center overflow-hidden border border-line bg-hull-2"
    >
      <span aria-hidden="true" className="font-display text-lg text-mute">
        {name.trim().charAt(0).toUpperCase()}
      </span>
      {icon && !failed && (
        // <img> plano: Cloudinary (o la wiki de Fandom de respaldo, que puede ser bloqueada) sin pasar por next/image; hace falta ref para detectar el fallo previo a la hidratación.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={ref}
          src={icon}
          alt={name}
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`absolute inset-0 size-full object-cover transition-opacity ${
            loaded ? "bg-hull-2 opacity-100" : "opacity-0"
          }`}
        />
      )}
    </span>
  );
}

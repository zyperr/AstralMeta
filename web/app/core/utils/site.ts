import type { Metadata } from "next";

/** URL pública del sitio, sin barra final. Se usa en canonical, Open Graph, sitemap y robots. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:4000").replace(
  /\/+$/,
  "",
);

/**
 * Open Graph base del sitio. Next reemplaza `openGraph` entero en cada página (merge superficial),
 * así que las páginas que definen el suyo deben esparcir esta constante para no perder estos campos.
 */
export const BASE_OPEN_GRAPH = {
  siteName: "AstralMeta",
  locale: "es_ES",
  type: "website",
} as const satisfies NonNullable<Metadata["openGraph"]>;

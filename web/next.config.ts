import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Arte de personajes y conos: repositorio de recursos de donde salen los datos del backend.
    remotePatterns: [
      new URL("https://raw.githubusercontent.com/Mar-7th/StarRailRes/**"),
      // Imágenes de enemigos (wiki de Fandom).
      new URL("https://static.wikia.nocookie.net/**"),
    ],
  },
};

export default nextConfig;

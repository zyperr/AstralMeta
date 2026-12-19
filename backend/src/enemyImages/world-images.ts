/** Carpeta de Cloudinary con las imágenes de los mundos del Universo Simulado. */
export const WORLD_IMAGE_FOLDER = 'astralmeta/simulated-universe';

/** public_id de la imagen de un mundo cuando la subimos nosotros. */
export function worldPublicId(world: number): string {
  return `${WORLD_IMAGE_FOLDER}/world-${world}`;
}

/**
 * Número de mundo a partir del nombre de un asset (`world-3`, `world-3_ab12cd`, `astralmeta/.../world-3`).
 * Cloudinary puede agregar un sufijo aleatorio en las subidas manuales. Devuelve null si no corresponde.
 */
export function worldNumberFromAssetName(name: string): number | null {
  const last = name.split('/').pop() ?? '';
  const match = /^world-(\d+)/i.exec(last);
  return match ? parseInt(match[1], 10) : null;
}

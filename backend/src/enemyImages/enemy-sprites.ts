import type { DimbreathMonsterTemplateRow } from '../interfaces/api_interfaces/dimbreath.interfaces.js';

/** Base de los sprites en el repo mixuanda/MHYwiki (Git LFS: hay que usar media.githubusercontent.com). */
export const SPRITE_BASE_URL =
  'https://media.githubusercontent.com/media/mixuanda/MHYwiki/master/site/images';

/** Carpeta de Cloudinary donde se guardan los sprites de enemigos. */
export const ENEMY_PUBLIC_ID_PREFIX = 'astralmeta/enemies/';

/** Carpeta de la Media Library donde se suben a mano imágenes cuyo nombre es el id del enemigo. */
export const ENEMY_MANUAL_FOLDER = 'astralmeta/enemies/manual';

const CLOUDINARY_HOST = 'res.cloudinary.com';
const UNKNOWN_SPRITE = 'monster_unknown.png';
const SAFE_FILE_NAME = /^[A-Za-z0-9_.-]+$/;

export interface SpriteSource {
  kind: 'figure' | 'icon';
  /** Nombre del archivo (basename), p. ej. `Monster_1002011.png`. */
  file: string;
}

/** Nombre de archivo de una ruta del juego; null si está vacía, no es texto o es el sprite genérico. */
function spriteFileName(path: unknown): string | null {
  if (typeof path !== 'string') return null;
  const file = path.trim().split(/[\\/]/).pop() ?? '';
  if (!file || file.toLowerCase() === UNKNOWN_SPRITE) return null;
  return SAFE_FILE_NAME.test(file) ? file : null;
}

/**
 * Candidatos de sprite por plantilla de enemigo, en orden de preferencia: figura (ImagePath)
 * y después icono (IconPath). Descarta rutas vacías y `Monster_Unknown.png`.
 */
export function buildEnemySpriteIndex(
  rows: unknown,
): Map<number, SpriteSource[]> {
  const index = new Map<number, SpriteSource[]>();
  if (!Array.isArray(rows)) return index;

  for (const row of rows as Partial<DimbreathMonsterTemplateRow>[]) {
    if (!row || typeof row.MonsterTemplateID !== 'number') continue;
    const sources: SpriteSource[] = [];
    const figure = spriteFileName(row.ImagePath);
    if (figure) sources.push({ kind: 'figure', file: figure });
    const icon = spriteFileName(row.IconPath);
    if (icon) sources.push({ kind: 'icon', file: icon });
    if (sources.length > 0) index.set(row.MonsterTemplateID, sources);
  }
  return index;
}

/** URL de descarga del PNG real en GitHub. */
export function spriteDownloadUrl(source: SpriteSource): string {
  const folder = source.kind === 'figure' ? 'monsterfigure' : 'mostericon';
  return `${SPRITE_BASE_URL}/${folder}/${source.file}`;
}

/** public_id en Cloudinary (sin extensión): `astralmeta/enemies/Monster_1` o `astralmeta/enemies/icon/Monster_1`. */
export function spritePublicId(source: SpriteSource): string {
  const name = source.file.replace(/\.[^.]+$/, '');
  return `${ENEMY_PUBLIC_ID_PREFIX}${source.kind === 'icon' ? 'icon/' : ''}${name}`;
}

/** true si la URL es de la entrega de Cloudinary (res.cloudinary.com). */
export function isCloudinaryUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    return new URL(url).hostname === CLOUDINARY_HOST;
  } catch {
    return false;
  }
}

/**
 * Id de enemigo a partir del nombre de un archivo subido a mano: los dígitos iniciales
 * (`5022020`, `5022020_abc123` o `5022020.png` dan 5022020). Null si no empieza con dígitos.
 */
export function manualEnemyId(name: string): number | null {
  const digits = /^\d+/.exec(name.trim())?.[0];
  if (!digits) return null;
  const id = parseInt(digits, 10);
  return Number.isSafeInteger(id) ? id : null;
}

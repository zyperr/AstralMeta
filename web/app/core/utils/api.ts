import type { CacheTag } from "./cache-tags";

// Único lugar que lee API_URL (definida en web/.env.local, termina en "/"). Solo existe en el servidor.
const API_URL = process.env.API_URL;

const REVALIDATE_SECONDS = 3600;

/** URL absoluta del backend para una ruta relativa (p. ej. "characters?limit=500"). Solo servidor. */
export function apiUrl(path: string): string {
  return `${API_URL}${path}`;
}

/**
 * GET compartido: cacheado `REVALIDATE_SECONDS`, invalidable por tag y con error en español.
 * Con `nullOn404` devuelve null si el backend responde 404.
 */
async function request<T>(
  path: string,
  tag: CacheTag,
  errorMessage: string,
  nullOn404: boolean,
): Promise<T | null> {
  const res = await fetch(apiUrl(path), {
    next: { revalidate: REVALIDATE_SECONDS, tags: [tag] },
  });

  if (nullOn404 && res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`${errorMessage}: ${res.status}`);
  }

  return (await res.json()) as T;
}

/** GET cacheado una hora e invalidable por tag; lanza `${errorMessage}: ${status}` si falla. */
export async function apiGet<T>(path: string, tag: CacheTag, errorMessage: string): Promise<T> {
  return (await request<T>(path, tag, errorMessage, false)) as T;
}

/** Igual que apiGet pero devuelve null ante 404 (para notFound() en las páginas de detalle). */
export async function apiGetOrNull<T>(
  path: string,
  tag: CacheTag,
  errorMessage: string,
): Promise<T | null> {
  return request<T>(path, tag, errorMessage, true);
}

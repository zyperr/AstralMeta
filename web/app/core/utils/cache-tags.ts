/**
 * Tags de la caché de datos de Next. Los `fetch` los declaran en `next.tags` y el backend
 * los invalida mediante `POST /api/revalidate` al terminar un sync.
 */
export const CACHE_TAGS = {
  characters: "characters",
  lightCones: "light-cones",
  searchIndex: "search-index",
  progression: "progression",
  materials: "materials",
  tiers: "tiers",
  teamStats: "team-stats",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

export const ALL_CACHE_TAGS: readonly CacheTag[] = Object.values(CACHE_TAGS);

export function isCacheTag(value: unknown): value is CacheTag {
  return typeof value === "string" && (ALL_CACHE_TAGS as readonly string[]).includes(value);
}

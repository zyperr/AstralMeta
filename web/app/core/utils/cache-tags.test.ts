import { describe, expect, it } from "vitest";
import { ALL_CACHE_TAGS, CACHE_TAGS, isCacheTag } from "./cache-tags";

describe("cache-tags", () => {
  it("incluye la etiqueta team-stats que invalida el sync de equipos", () => {
    expect(CACHE_TAGS.teamStats).toBe("team-stats");
    expect(ALL_CACHE_TAGS).toContain("team-stats");
    expect(isCacheTag("team-stats")).toBe(true);
  });

  it("sigue reconociendo las etiquetas anteriores y rechaza las desconocidas", () => {
    expect(isCacheTag("characters")).toBe(true);
    expect(isCacheTag("tiers")).toBe(true);
    expect(isCacheTag("team_stats")).toBe(false);
    expect(isCacheTag(42)).toBe(false);
  });
});

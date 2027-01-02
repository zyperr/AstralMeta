import { describe, expect, it } from "vitest";
import { parseCharacterRouteId } from "./route-id";

describe("parseCharacterRouteId (JD-B-004)", () => {
  it.each([
    ["1", 1],
    ["1102", 1102],
    ["8003", 8003],
    ["999999999", 999_999_999],
  ])("acepta %s", (value, expected) => {
    expect(parseCharacterRouteId(value)).toBe(expected);
  });

  // Igual que el IdParamDto del backend: entero desde 1. Los ceros a la izquierda darían otra URL del mismo personaje.
  it.each(["0", "00", "01", "0001102", "-1", "1.5", "abc", "", " 1", "1e3", "1000000000"])("rechaza %j", (value) => {
    expect(parseCharacterRouteId(value)).toBeNull();
  });
});

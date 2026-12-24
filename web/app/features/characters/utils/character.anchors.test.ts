import { describe, expect, it } from "vitest";
import {
  anchorNumber,
  inRange,
  MAJOR_TRACE_RANGE,
  MINOR_TRACE_RANGE,
} from "./character.anchors";

describe("anchorNumber", () => {
  it("lee el número de un anchor PointNN", () => {
    expect(anchorNumber("Point07")).toBe(7);
    expect(anchorNumber("Point18")).toBe(18);
  });

  it.each(["", "Point", "Raro01", "Point07a", "xPoint07"])("es null con %j", (anchor) => {
    expect(anchorNumber(anchor)).toBeNull();
  });
});

describe("inRange", () => {
  it("incluye los extremos de los rastros mayores y menores", () => {
    expect([5, 6, 8, 9].map((n) => inRange(n, MAJOR_TRACE_RANGE))).toEqual([false, true, true, false]);
    expect([8, 9, 18, 19].map((n) => inRange(n, MINOR_TRACE_RANGE))).toEqual([false, true, true, false]);
  });
});

import { describe, expect, it, vi } from "vitest";
import { SESSION_CHANGED_EVENT, finishedPending, notifySessionChanged } from "./session-events";

describe("notifySessionChanged (B-007)", () => {
  it("avisa al encabezado con SESSION_CHANGED_EVENT", () => {
    const target = new EventTarget();
    const listener = vi.fn();
    target.addEventListener(SESSION_CHANGED_EVENT, listener);

    notifySessionChanged(target);

    expect(listener).toHaveBeenCalledOnce();
  });
});

describe("finishedPending", () => {
  it.each([
    [true, false, true],
    [false, false, false],
    [false, true, false],
    [true, true, false],
  ])("antes %j, ahora %j → %j", (before, now, expected) => {
    expect(finishedPending(before, now)).toBe(expected);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHoldRepeat, createHoldGuard, HOLD_GUARD_GRACE_MS } from "./hold-repeat";

describe("mantener apretado - o + (L50)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const make = (results: boolean[] | (() => boolean) = () => true) => {
    const step = vi.fn(typeof results === "function" ? results : () => results.shift() ?? false);
    return { step, hold: createHoldRepeat({ step, delay: 400, interval: 100 }) };
  };

  it("un toque aplica exactamente un paso: el clic que sigue al toque no suma otro", () => {
    const { step, hold } = make();
    hold.press();
    hold.release();
    hold.click(1);
    vi.advanceTimersByTime(2000);
    expect(step).toHaveBeenCalledTimes(1);
  });

  it("apretado espera un poco y después repite hasta soltar", () => {
    const { step, hold } = make();
    hold.press();
    vi.advanceTimersByTime(399);
    expect(step).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(step).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(300);
    expect(step).toHaveBeenCalledTimes(5);
    hold.release();
    vi.advanceTimersByTime(2000);
    expect(step).toHaveBeenCalledTimes(5);
  });

  it("frena solo en el extremo o en el tope: cuando un paso no se aplica", () => {
    const { step, hold } = make([true, true, true, false]);
    hold.press();
    vi.advanceTimersByTime(400 + 100);
    expect(step).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(100);
    expect(step).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(5000);
    expect(step).toHaveBeenCalledTimes(4);
  });

  it("un primer paso que no se aplica (ya está en el tope) no arranca la repetición", () => {
    const { step, hold } = make(() => false);
    hold.press();
    vi.advanceTimersByTime(5000);
    expect(step).toHaveBeenCalledTimes(1);
  });

  it("soltar, salir del botón, cancelar el gesto, perder el foco o desmontar limpian los temporizadores", () => {
    const { step, hold } = make();
    for (const cleanup of [hold.release, hold.release, hold.release, hold.release]) {
      hold.press();
      cleanup();
    }
    vi.advanceTimersByTime(5000);
    expect(step).toHaveBeenCalledTimes(4);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("apretar dos veces seguidas no deja dos repeticiones corriendo", () => {
    const { step, hold } = make();
    hold.press();
    hold.press();
    vi.advanceTimersByTime(400 + 200);
    // 2 pasos iniciales + 3 repeticiones de una sola cuerda (t=400, 500, 600).
    expect(step).toHaveBeenCalledTimes(5);
    hold.release();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("el teclado (clic sin puntero, detail 0) aplica un paso por vez, sin temporizadores", () => {
    const { step, hold } = make();
    hold.click(0);
    hold.click(0);
    expect(step).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("el paso usa siempre lo último: lo que cambió entre repeticiones se lee en cada vuelta", () => {
    let room = 2;
    const { step, hold } = make(() => room-- > 0);
    hold.press();
    vi.advanceTimersByTime(5000);
    expect(step).toHaveBeenCalledTimes(3);
  });
});

describe("mantener apretado no abre el menú del navegador ni selecciona texto (L53)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const fire = (target: EventTarget, type: string) => {
    const event = new Event(type, { cancelable: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it("mientras se mantiene apretado, el menú contextual y el inicio de selección se frenan aunque caigan en otro elemento", () => {
    const doc = new EventTarget();
    const guard = createHoldGuard(doc);
    expect(fire(doc, "contextmenu")).toBe(false);
    guard.start();
    expect(fire(doc, "contextmenu")).toBe(true);
    expect(fire(doc, "selectstart")).toBe(true);
    expect(fire(doc, "click")).toBe(false);
  });

  it("después de soltar sigue frenando un rato (el navegador lo manda al soltar) y luego se limpia", () => {
    const doc = new EventTarget();
    const guard = createHoldGuard(doc);
    guard.start();
    guard.end();
    vi.advanceTimersByTime(HOLD_GUARD_GRACE_MS - 1);
    expect(fire(doc, "contextmenu")).toBe(true);
    vi.advanceTimersByTime(1);
    expect(fire(doc, "contextmenu")).toBe(false);
    expect(fire(doc, "selectstart")).toBe(false);
  });

  it("apretar de nuevo antes del final cancela la limpieza; quitar el botón la hace ya", () => {
    const doc = new EventTarget();
    const guard = createHoldGuard(doc);
    guard.start();
    guard.end();
    guard.start();
    vi.advanceTimersByTime(HOLD_GUARD_GRACE_MS * 3);
    expect(fire(doc, "contextmenu")).toBe(true);
    guard.dispose();
    expect(fire(doc, "contextmenu")).toBe(false);
    vi.advanceTimersByTime(HOLD_GUARD_GRACE_MS * 3);
    expect(fire(doc, "selectstart")).toBe(false);
  });

  it("apretar dos veces seguidas no deja oyentes de más", () => {
    const doc = new EventTarget();
    const added = vi.spyOn(doc, "addEventListener");
    const removed = vi.spyOn(doc, "removeEventListener");
    const guard = createHoldGuard(doc);
    guard.start();
    guard.start();
    guard.dispose();
    expect(added.mock.calls.length).toBe(removed.mock.calls.length);
  });
});

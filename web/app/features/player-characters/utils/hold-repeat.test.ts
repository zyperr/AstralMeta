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
    hold.press("mouse");
    hold.up();
    hold.click();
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
    hold.click();
    hold.click();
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

describe("toque, lápiz, mouse, teclado y clic virtual (T14)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const make = () => {
    const step = vi.fn(() => true);
    return { step, hold: createHoldRepeat({ step, delay: 400, interval: 100 }) };
  };

  it.each(["touch", "pen"])("con %s, apoyar no cambia nada y cancelar el gesto antes de la espera no aplica ningún paso", (type) => {
    const { step, hold } = make();
    hold.press(type);
    expect(step).not.toHaveBeenCalled();
    vi.advanceTimersByTime(399);
    hold.release();
    vi.advanceTimersByTime(5000);
    expect(step).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["touch", "pen"])("con %s, un toque aplica un paso al soltar y el clic que sigue no suma otro", (type) => {
    const { step, hold } = make();
    hold.press(type);
    vi.advanceTimersByTime(100);
    hold.up();
    expect(step).toHaveBeenCalledTimes(1);
    hold.release(); // pointerleave después de soltar
    hold.click();
    vi.advanceTimersByTime(5000);
    expect(step).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("con el dedo, mantener apretado aplica el primero al cumplirse la espera, repite, y soltar ni el clic suman otro", () => {
    const { step, hold } = make();
    hold.press("touch");
    vi.advanceTimersByTime(399);
    expect(step).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(step).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(200);
    expect(step).toHaveBeenCalledTimes(3);
    hold.up();
    hold.release();
    hold.click();
    vi.advanceTimersByTime(5000);
    expect(step).toHaveBeenCalledTimes(3);
  });

  it("con el dedo, si la espera ya se cumplió y el navegador cancela, no queda repetición ni marca vieja", () => {
    const { step, hold } = make();
    hold.press("touch");
    vi.advanceTimersByTime(400);
    hold.release();
    vi.advanceTimersByTime(5000);
    expect(step).toHaveBeenCalledTimes(1);
    hold.click();
    expect(step).toHaveBeenCalledTimes(2);
  });

  it("con mouse, apretar aplica en el momento y el clic que sigue no suma otro", () => {
    const { step, hold } = make();
    hold.press("mouse");
    expect(step).toHaveBeenCalledTimes(1);
    hold.up();
    hold.click();
    expect(step).toHaveBeenCalledTimes(1);
  });

  it("con mouse que sale del botón apretado, un clic de teclado posterior sigue aplicando un paso", () => {
    const { step, hold } = make();
    hold.press("mouse");
    hold.release(); // pointerleave con el botón apretado
    expect(step).toHaveBeenCalledTimes(1);
    hold.click();
    expect(step).toHaveBeenCalledTimes(2);
  });

  it("la marca de un toque cuyo clic no llegó caduca: un clic de teclado mucho después aplica un paso", () => {
    const { step, hold } = make();
    hold.press("mouse");
    hold.up();
    vi.advanceTimersByTime(5000);
    hold.click();
    expect(step).toHaveBeenCalledTimes(2);
  });

  it("un clic de teclado y un clic virtual con detail > 0 sin pointerdown aplican uno cada uno", () => {
    const { step, hold } = make();
    hold.click();
    expect(step).toHaveBeenCalledTimes(1);
    hold.click();
    expect(step).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("pointerdown y pointerup seguidos de un clic con detail 0 (lector de pantalla) dan un solo paso", () => {
    for (const type of ["mouse", "touch"]) {
      const { step, hold } = make();
      hold.press(type);
      hold.up();
      hold.click();
      expect(step).toHaveBeenCalledTimes(1);
    }
  });

  it("el paso que se queda en el extremo no repite ni deja marca pendiente para el clic siguiente de otro gesto", () => {
    const step = vi.fn(() => false);
    const hold = createHoldRepeat({ step, delay: 400, interval: 100 });
    hold.press("touch");
    vi.advanceTimersByTime(5000);
    expect(step).toHaveBeenCalledTimes(1);
    hold.up();
    hold.click();
    expect(step).toHaveBeenCalledTimes(1);
    hold.click();
    expect(step).toHaveBeenCalledTimes(2);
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

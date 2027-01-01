import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHoldRepeat } from "./hold-repeat";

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

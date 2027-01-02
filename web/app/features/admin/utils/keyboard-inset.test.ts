import { describe, expect, it } from "vitest";
import { keyboardInset } from "./keyboard-inset";

describe("keyboardInset (teclado en pantalla)", () => {
  it("sin teclado, el viewport visual es igual al de la página: no hay nada que correr", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 844, visualOffsetTop: 0, scale: 1 })).toEqual({ bottom: 0, height: 844 });
  });

  it("con teclado, lo que tapa es la diferencia y el alto disponible es el del viewport visual", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 520, visualOffsetTop: 0, scale: 1 })).toEqual({ bottom: 324, height: 520 });
  });

  it("si el viewport visual se corrió hacia abajo, lo que tapa es menos", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 520, visualOffsetTop: 100, scale: 1 })).toEqual({ bottom: 224, height: 520 });
  });

  it("una diferencia chica (barra del navegador) no se toma por teclado", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 800, visualOffsetTop: 0, scale: 1 })).toEqual({ bottom: 0, height: 844 });
  });

  it("con zoom (pellizcar) el viewport visual también es más chico, pero no es un teclado", () => {
    expect(keyboardInset({ layoutHeight: 844, visualHeight: 400, visualOffsetTop: 0, scale: 2 })).toEqual({ bottom: 0, height: 844 });
  });

  it("nunca da negativos", () => {
    expect(keyboardInset({ layoutHeight: 600, visualHeight: 700, visualOffsetTop: 0, scale: 1 }).bottom).toBe(0);
  });
});

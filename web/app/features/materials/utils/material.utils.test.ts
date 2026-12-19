import { describe, expect, it } from "vitest";
import { domainShortName, worldsLabel } from "./material.utils";

describe("domainShortName", () => {
  it("quita el prefijo del tipo", () => {
    expect(domainShortName("Cáliz (oro): Flor de éter")).toBe("Flor de éter");
    expect(domainShortName("Universo Simulado: Mundo 9")).toBe("Mundo 9");
    expect(domainShortName("Ecos de la guerra: El fin del Hielo Eterno")).toBe(
      "El fin del Hielo Eterno",
    );
  });

  it("corta solo en el primer ': '", () => {
    expect(domainShortName("A: B: C")).toBe("B: C");
  });

  it("deja el nombre tal cual si no hay prefijo", () => {
    expect(domainShortName("Sin prefijo")).toBe("Sin prefijo");
    expect(domainShortName("Hora 12:30")).toBe("Hora 12:30");
  });

  it("deja el nombre tal cual si después del prefijo no queda nada", () => {
    expect(domainShortName("Cáliz (oro): ")).toBe("Cáliz (oro): ");
    expect(domainShortName("Cáliz (oro):    ")).toBe("Cáliz (oro):    ");
  });
});

describe("worldsLabel", () => {
  it("sin mundos devuelve una cadena vacía", () => {
    expect(worldsLabel([])).toBe("");
  });

  it("un mundo va en singular", () => {
    expect(worldsLabel([9])).toBe("Mundo 9");
  });

  it("separa con comas los mundos no consecutivos o de a dos", () => {
    expect(worldsLabel([3, 9])).toBe("Mundos 3, 9");
    expect(worldsLabel([3, 4])).toBe("Mundos 3, 4");
  });

  it("abrevia con guion largo los tramos de tres o más", () => {
    expect(worldsLabel([1, 2, 3, 4, 5, 6, 7, 8])).toBe("Mundos 1–8");
    expect(worldsLabel([1, 2, 3, 6, 8])).toBe("Mundos 1–3, 6, 8");
    expect(worldsLabel([1, 2, 5, 6, 7])).toBe("Mundos 1, 2, 5–7");
  });
});

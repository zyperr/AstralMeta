import { describe, expect, it } from "vitest";
import { latestPatch } from "./patch";

describe("latestPatch", () => {
  it("compara la versión menor como número: 3.10 es posterior a 3.8", () => {
    expect(latestPatch(["3.8", "3.10"])).toBe("3.10");
    expect(latestPatch(["3.10", "3.8"])).toBe("3.10");
  });

  it("compara primero la versión mayor: 4.0 es posterior a 3.10", () => {
    expect(latestPatch(["4.0", "3.10"])).toBe("4.0");
    expect(latestPatch(["3.10", "4.0"])).toBe("4.0");
  });

  it("con parches iguales devuelve ese parche", () => {
    expect(latestPatch(["3.8", "3.8"])).toBe("3.8");
  });

  it("con uno solo lo devuelve recortado", () => {
    expect(latestPatch([" 3.8 \n"])).toBe("3.8");
    expect(latestPatch([null, "3.7", undefined])).toBe("3.7");
  });

  it("es null si no queda ninguno", () => {
    expect(latestPatch([])).toBeNull();
    expect(latestPatch([null, undefined])).toBeNull();
  });

  it.each(["v3", "3", "3.8.1", "3.", ".8", "", "   "])("ignora el inválido %j", (invalid) => {
    expect(latestPatch([invalid])).toBeNull();
    expect(latestPatch([invalid, "1.0"])).toBe("1.0");
  });

  it("ignora lo que no es texto", () => {
    const values = [3.8, {}, ["9.9"], true] as unknown as string[];
    expect(latestPatch(values)).toBeNull();
    expect(latestPatch([...values, "2.1"])).toBe("2.1");
  });
});

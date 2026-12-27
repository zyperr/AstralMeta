import { describe, expect, it } from "vitest";
import { apiErrorMessages } from "./api-messages";

const GENERIC = "La API rechazó los datos. Revísalos e inténtalo de nuevo.";

describe("apiErrorMessages", () => {
  it("lee un mensaje de texto", () => {
    expect(apiErrorMessages({ statusCode: 404, message: "Personaje no encontrado" })).toEqual([
      "Personaje no encontrado",
    ]);
  });

  it("lee una lista y descarta lo que no es texto o está vacío", () => {
    expect(apiErrorMessages({ message: ["uno", "", "  ", 3, null, "dos"] })).toEqual([
      "uno",
      "dos",
    ]);
  });

  it.each([
    ["sin cuerpo", undefined],
    ["nulo", null],
    ["texto suelto", "<html>"],
    ["sin message", { error: "Bad Request" }],
    ["con message vacío", { message: "" }],
    ["con lista vacía", { message: [] }],
    ["con message de otro tipo", { message: { a: 1 } }],
  ])("%s usa el texto genérico", (_, value) => {
    expect(apiErrorMessages(value)).toEqual([GENERIC]);
  });

  it("limita la cantidad y el largo", () => {
    const messages = apiErrorMessages({
      message: Array.from({ length: 50 }, (_, i) => `${i}-${"x".repeat(1000)}`),
    });
    expect(messages).toHaveLength(10);
    expect(messages.every((message) => message.length === 300)).toBe(true);
  });
});

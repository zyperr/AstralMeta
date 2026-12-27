import { describe, expect, it } from "vitest";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import {
  characterAccessibleName,
  characterDetail,
  countCharacters,
  emptyMessage,
} from "./content-status.labels";

const robin: PanelCharacter = {
  id: 1309,
  name: "Robin",
  icon: "",
  element: "physical",
  elementLabel: "Físico",
  path: "harmony",
  pathLabel: "Armonía",
  hasBuild: true,
  hasSummary: false,
};

describe("textos de un personaje", () => {
  it("el detalle incluye elemento y vía", () => {
    expect(characterDetail(robin)).toBe("Robin, Físico, Armonía");
  });

  it("el nombre accesible añade el estado de build y resumen", () => {
    expect(characterAccessibleName(robin)).toBe("Robin, Físico, Armonía. Con build, sin resumen");
    expect(characterAccessibleName({ ...robin, hasBuild: false, hasSummary: true })).toBe(
      "Robin, Físico, Armonía. Sin build, con resumen",
    );
  });
});

describe("countCharacters", () => {
  it.each([
    [0, "0 personajes"],
    [1, "1 personaje"],
    [12, "12 personajes"],
  ])("%i", (count, text) => {
    expect(countCharacters(count)).toBe(text);
  });
});

describe("emptyMessage", () => {
  it("con búsqueda la cita", () => {
    expect(emptyMessage(94, "zzz")).toBe(
      "Ningún personaje coincide con “zzz”. Prueba con otro nombre o quita el filtro.",
    );
  });

  it.each(["", "   "])("sin búsqueda (%j) dice que no queda nada pendiente", (query) => {
    expect(emptyMessage(94, query)).toBe("No queda ninguno pendiente en este filtro.");
  });

  it("sin personajes en la base pide sincronizar", () => {
    expect(emptyMessage(0, "zzz")).toBe(
      "Todavía no hay personajes. Sincroniza los datos del juego para empezar.",
    );
  });
});

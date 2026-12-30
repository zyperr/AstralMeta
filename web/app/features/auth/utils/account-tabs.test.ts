import { describe, expect, it } from "vitest";
import { ACCOUNT_TABS, initialAccountTab, nextTabIndex } from "./account-tabs";

describe("pestañas de /cuenta", () => {
  it("Perfil, Seguridad y Juego, en ese orden", () => {
    expect(ACCOUNT_TABS.map((tab) => tab.id)).toEqual(["perfil", "seguridad", "juego"]);
    expect(ACCOUNT_TABS.map((tab) => tab.label)).toEqual(["Perfil", "Seguridad", "Juego"]);
  });

  it("la pestaña inicial: Perfil por defecto, Seguridad al volver de un proveedor, Juego si se pide", () => {
    expect(initialAccountTab({ fromProvider: false })).toBe("perfil");
    expect(initialAccountTab({ fromProvider: true })).toBe("seguridad");
    expect(initialAccountTab({ pestana: "juego", fromProvider: false })).toBe("juego");
    expect(initialAccountTab({ pestana: "otra", fromProvider: false })).toBe("perfil");
  });

  // El comportamiento previo de las flechas, Inicio y Fin se conserva con la pestaña nueva.
  it.each([
    ["ArrowRight", 0, 1],
    ["ArrowRight", 2, 0],
    ["ArrowLeft", 0, 2],
    ["ArrowLeft", 2, 1],
    ["Home", 2, 0],
    ["End", 0, 2],
  ])("%s desde %s va a %s", (key, from, to) => {
    expect(nextTabIndex(key, from, 3)).toBe(to);
  });

  it("otras teclas no mueven nada", () => {
    expect(nextTabIndex("Tab", 0, 3)).toBeNull();
    expect(nextTabIndex("Enter", 1, 3)).toBeNull();
  });
});

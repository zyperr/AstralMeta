import { describe, expect, it } from "vitest";
import { formatSkillParam, parseSkillDescription } from "./skill-description";

const text = (t: string) => ({ kind: "text", text: t });
const dyn = (t: string) => ({ kind: "value", text: t, dynamic: true });
const lit = (t: string) => ({ kind: "value", text: t, dynamic: false });
const dmg = (t: string, element: string) => ({ kind: "damage", text: t, element });

describe("formatSkillParam", () => {
  it("[i] trunca", () => {
    expect(formatSkillParam(0.525, "i", true)).toBe("52");
  });
  it("corrige el error de coma flotante", () => {
    expect(formatSkillParam(1.1, "i", true)).toBe("110");
    expect(formatSkillParam(0.29, "i", true)).toBe("29");
  });
  it("[fK] usa coma decimal y K decimales", () => {
    expect(formatSkillParam(0.125, "f1", true)).toBe("12,5");
    expect(formatSkillParam(1.1, "f1", true)).toBe("110,0");
    expect(formatSkillParam(0.1234, "f2", false)).toBe("0,12");
  });
  it("sin separador de miles", () => {
    expect(formatSkillParam(12345, "i", false)).toBe("12345");
  });
});

describe("parseSkillDescription", () => {
  const seele = "Inflige un #1[i]% del ATQ de Seele como Daño Cuántico a un enemigo.";

  it("sustituye placeholders [i] con % según el nivel", () => {
    const params = [[0.5], [0.6]];
    expect(parseSkillDescription(seele, params[0], { protectedTerms: ["Seele"] })).toEqual([
      [
        text("Inflige un "),
        dyn("50%"),
        text(" del ATQ de Seele como "),
        dmg("Daño Cuántico", "quantum"),
        text(" a un enemigo."),
      ],
    ]);
    expect(parseSkillDescription(seele, params[1])[0][1]).toEqual(dyn("60%"));
  });

  it("[i] sin % deja el texto siguiente aparte", () => {
    expect(parseSkillDescription("Invisibilidad durante #1[i] s.", [20])).toEqual([
      [text("Invisibilidad durante "), dyn("20"), text(" s.")],
    ]);
  });

  it("[f1] y [f2] con coma decimal", () => {
    expect(parseSkillDescription("#1[f1]% y #2[f2]", [0.125, 3.5])).toEqual([
      [dyn("12,5%"), text(" y "), dyn("3,50")],
    ]);
  });

  it("trunca [i] y corrige coma flotante", () => {
    expect(parseSkillDescription("#1[i]%", [0.525])[0]).toEqual([dyn("52%")]);
    expect(parseSkillDescription("#1[i]%", [1.1])[0]).toEqual([dyn("110%")]);
  });

  it("separa por saltos de línea", () => {
    const lines = parseSkillDescription("Uno\n\nDos #1[i]", [3]);
    expect(lines).toEqual([[text("Uno")], [], [text("Dos "), dyn("3")]]);
  });

  it("resalta números literales", () => {
    expect(parseSkillDescription("Dura 2 turnos. Sube 1/2/3 y 12,5%.", undefined)[0]).toEqual([
      text("Dura "),
      lit("2"),
      text(" turnos. Sube "),
      lit("1/2/3"),
      text(" y "),
      lit("12,5%"),
      text("."),
    ]);
  });

  it("no resalta dígitos pegados a letras", () => {
    expect(parseSkillDescription("Usa A2 y 3x y B12", undefined)).toEqual([
      [text("Usa A2 y 3x y B12")],
    ]);
  });

  it("respeta protectedTerms", () => {
    const line = "Silver Wolf Niv. 999 inflige 5 de daño";
    expect(parseSkillDescription(line, undefined, { protectedTerms: ["Silver Wolf Niv. 999"] })[0]).toEqual([
      text("Silver Wolf Niv. 999 inflige "),
      lit("5"),
      text(" de daño"),
    ]);
    // Sin protegerlo, el número del nombre se resaltaría.
    expect(parseSkillDescription(line, undefined)[0]).toContainEqual(lit("999"));
  });

  it("detecta daño elemental sin distinguir mayúsculas", () => {
    const tokens = parseSkillDescription(
      "Daño de Rayo, daño de fuego, Daño Físico y Daño de Hielo",
      undefined,
    )[0];
    expect(tokens).toEqual([
      dmg("Daño de Rayo", "thunder"),
      text(", "),
      dmg("daño de fuego", "fire"),
      text(", "),
      dmg("Daño Físico", "physical"),
      text(" y "),
      dmg("Daño de Hielo", "ice"),
    ]);
  });

  it("no trata como elemento Daño CRIT ni Daño de Exultación", () => {
    expect(parseSkillDescription("Daño CRIT y Daño de Exultación y Daño verdadero", undefined)).toEqual([
      [text("Daño CRIT y Daño de Exultación y Daño verdadero")],
    ]);
  });

  it("resuelve los marcadores de género con la forma M", () => {
    expect(
      parseSkillDescription("Ataque {F#de la}{M#del} Trazacaminos, est{F#a}{M#e} {F#La}{M#El} fin", undefined),
    ).toEqual([[text("Ataque del Trazacaminos, este El fin")]]);
  });

  it("sin params muestra —", () => {
    expect(parseSkillDescription("Inflige #1[i]% de daño", undefined)[0]).toEqual([
      text("Inflige — de daño"),
    ]);
    expect(parseSkillDescription("Inflige #1[i]% de daño", [])[0]).toEqual([
      text("Inflige — de daño"),
    ]);
  });

  it("índice fuera de rango muestra —", () => {
    expect(parseSkillDescription("#1[i] y #5[i]%", [4])[0]).toEqual([dyn("4"), text(" y —")]);
  });
});

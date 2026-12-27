import { describe, expect, it } from "vitest";
import {
  formatGameParam,
  gameTextToParagraphs,
  gameTextToPlain,
  hasValueMarkers,
  parseGameText,
  resolveNickname,
} from "./game-text";

const text = (t: string) => ({ kind: "text", text: t });
const dyn = (t: string) => ({ kind: "value", text: t, dynamic: true });
const lit = (t: string) => ({ kind: "value", text: t, dynamic: false });
const dmg = (t: string, element: string) => ({ kind: "damage", text: t, element });

describe("formatGameParam", () => {
  it("[i] conserva los decimales que tenga el valor", () => {
    expect(formatGameParam(0.525, "i", true)).toBe("52,5");
    expect(formatGameParam(7.5, "i", false)).toBe("7,5");
    expect(formatGameParam(0.4375, "i", true)).toBe("43,75");
  });
  it("[i] sin decimales queda entero", () => {
    expect(formatGameParam(0.5, "i", true)).toBe("50");
    expect(formatGameParam(3, "i", false)).toBe("3");
  });
  it("muestra 2 decimales como máximo", () => {
    expect(formatGameParam(0.40625, "i", true)).toBe("40,63");
  });
  it("Sentimiento compartido, de S1 a S5", () => {
    const heal = [0.1, 0.125, 0.15, 0.175, 0.2].map((v) => formatGameParam(v, "i", true));
    expect(heal).toEqual(["10", "12,5", "15", "17,5", "20"]);
  });
  it("corrige el error de coma flotante", () => {
    expect(formatGameParam(1.1, "i", true)).toBe("110");
    expect(formatGameParam(0.29, "i", true)).toBe("29");
  });
  it("[fK] usa coma decimal y K decimales", () => {
    expect(formatGameParam(0.125, "f1", true)).toBe("12,5");
    expect(formatGameParam(1.1, "f1", true)).toBe("110,0");
    expect(formatGameParam(0.1234, "f2", false)).toBe("0,12");
  });
  it("sin separador de miles", () => {
    expect(formatGameParam(12345, "i", false)).toBe("12345");
  });
  it("[f1] y [f2] con porcentaje", () => {
    expect(formatGameParam(0.0125, "f1", true)).toBe("1,25");
    expect(formatGameParam(0.0125, "f2", true)).toBe("1,25");
  });
});

describe("parseGameText", () => {
  const seele = "Inflige un #1[i]% del ATQ de Seele como Daño Cuántico a un enemigo.";

  it("sustituye placeholders [i] con % según el nivel", () => {
    const params = [[0.5], [0.6]];
    expect(parseGameText(seele, params[0], { protectedTerms: ["Seele"] })).toEqual([
      [
        text("Inflige un "),
        dyn("50%"),
        text(" del ATQ de Seele como "),
        dmg("Daño Cuántico", "quantum"),
        text(" a un enemigo."),
      ],
    ]);
    expect(parseGameText(seele, params[1])[0][1]).toEqual(dyn("60%"));
  });

  it("[i] sin % deja el texto siguiente aparte", () => {
    expect(parseGameText("Invisibilidad durante #1[i] s.", [20])).toEqual([
      [text("Invisibilidad durante "), dyn("20"), text(" s.")],
    ]);
  });

  it("[f1] y [f2] con coma decimal", () => {
    expect(parseGameText("#1[f1]% y #2[f2]", [0.125, 3.5])).toEqual([
      [dyn("12,5%"), text(" y "), dyn("3,50")],
    ]);
  });

  it("[i] conserva decimales y corrige coma flotante", () => {
    expect(parseGameText("#1[i]%", [0.525])[0]).toEqual([dyn("52,5%")]);
    expect(parseGameText("#1[i]%", [1.1])[0]).toEqual([dyn("110%")]);
  });

  it("separa por saltos de línea", () => {
    const lines = parseGameText("Uno\n\nDos #1[i]", [3]);
    expect(lines).toEqual([[text("Uno")], [], [text("Dos "), dyn("3")]]);
  });

  it("resalta números literales", () => {
    expect(parseGameText("Dura 2 turnos. Sube 1/2/3 y 12,5%.", undefined)[0]).toEqual([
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
    expect(parseGameText("Usa A2 y 3x y B12", undefined)).toEqual([
      [text("Usa A2 y 3x y B12")],
    ]);
  });

  it("respeta protectedTerms", () => {
    const line = "Silver Wolf Niv. 999 inflige 5 de daño";
    expect(parseGameText(line, undefined, { protectedTerms: ["Silver Wolf Niv. 999"] })[0]).toEqual([
      text("Silver Wolf Niv. 999 inflige "),
      lit("5"),
      text(" de daño"),
    ]);
    // Sin protegerlo, el número del nombre se resaltaría.
    expect(parseGameText(line, undefined)[0]).toContainEqual(lit("999"));
  });

  it("detecta daño elemental sin distinguir mayúsculas", () => {
    const tokens = parseGameText(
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
    expect(parseGameText("Daño CRIT y Daño de Exultación y Daño verdadero", undefined)).toEqual([
      [text("Daño CRIT y Daño de Exultación y Daño verdadero")],
    ]);
  });

  it("resuelve los marcadores de género con la forma M", () => {
    expect(
      parseGameText("Ataque {F#de la}{M#del} Trazacaminos, est{F#a}{M#e} {F#La}{M#El} fin", undefined),
    ).toEqual([[text("Ataque del Trazacaminos, este El fin")]]);
  });

  it("sin params muestra —", () => {
    expect(parseGameText("Inflige #1[i]% de daño", undefined)[0]).toEqual([
      text("Inflige — de daño"),
    ]);
    expect(parseGameText("Inflige #1[i]% de daño", [])[0]).toEqual([
      text("Inflige — de daño"),
    ]);
  });

  it("índice fuera de rango muestra —", () => {
    expect(parseGameText("#1[i] y #5[i]%", [4])[0]).toEqual([dyn("4"), text(" y —")]);
  });

  it("limpia las etiquetas del juego", () => {
    expect(
      parseGameText(
        "<color=#f29e38ff>Daño de Rayo</color> <u>sube</u> <unbreak>#1[i]%</unbreak>.",
        [0.2],
      ),
    ).toEqual([[dmg("Daño de Rayo", "thunder"), text(" sube "), dyn("20%"), text(".")]]);
  });

  it("Seele E1: valores dentro de <unbreak>", () => {
    const desc =
      "Cuando la Prob. CRIT es igual o inferior al <unbreak>#1[i]%</unbreak>, la Prob. CRIT aumenta en un <unbreak>#2[i]%</unbreak>.";
    const tokens = parseGameText(desc, [0.8, 0.15])[0];
    expect(tokens).toContainEqual(dyn("80%"));
    expect(tokens).toContainEqual(dyn("15%"));
    expect(tokens.map((t) => t.text).join("")).not.toContain("<");
  });

  it("género: female usa la forma F", () => {
    const desc = "Ataque {F#de la}{M#del} Trazacaminos, est{F#a}{M#e} fin";
    expect(parseGameText(desc, undefined, { gender: "female" })).toEqual([
      [text("Ataque de la Trazacaminos, esta fin")],
    ]);
    expect(parseGameText(desc, undefined)).toEqual([[text("Ataque del Trazacaminos, este fin")]]);
  });

  it("género: marcadores sueltos", () => {
    expect(parseGameText("Hola {F#ella}{M#él} y {F#solo F} y {M#solo M}.", undefined, { gender: "male" })).toEqual([
      [text("Hola él y  y solo M.")],
    ]);
    expect(parseGameText("{F#solo F}|{M#solo M}", undefined, { gender: "female" })).toEqual([
      [text("solo F|")],
    ]);
  });

  it("[f1]% y [f2]% con coma decimal", () => {
    expect(parseGameText("#1[f1]% y #2[f2]%", [0.0125, 0.0125])[0]).toEqual([
      dyn("1,25%"),
      text(" y "),
      dyn("1,25%"),
    ]);
  });

  it("texto de cono con daño elemental", () => {
    const desc = "Aumenta el <unbreak>#1[i]%</unbreak> el Daño de Rayo del portador.";
    expect(parseGameText(desc, [0.12])[0]).toEqual([
      text("Aumenta el "),
      dyn("12%"),
      text(" el "),
      dmg("Daño de Rayo", "thunder"),
      text(" del portador."),
    ]);
  });
});

describe("gameTextToPlain", () => {
  it("quita marcadores, etiquetas y resuelve el género", () => {
    expect(
      gameTextToPlain("Aumenta <unbreak>#1[i]%</unbreak> la VEL {F#de la}{M#del} portador<u>.</u>"),
    ).toBe("Aumenta la VEL del portador.");
    expect(gameTextToPlain("{F#de la}{M#del} portador", { gender: "female" })).toBe("de la portador");
  });
  it("quita marcadores con formato decimal", () => {
    expect(gameTextToPlain("Sube #1[f1]% y #2[f2] puntos\nfin")).toBe("Sube y puntos fin");
  });
});

describe("gameTextToParagraphs", () => {
  it("divide la introducción en párrafos", () => {
    const seele =
      "Miembro importante de Llamarada, la organización de resistencia del Bajomundo. Su nombre en clave es Babochka.\nEs muy franca y directa, pero también esconde un lado delicado en su interior.";
    expect(gameTextToParagraphs(seele)).toEqual([
      "Miembro importante de Llamarada, la organización de resistencia del Bajomundo. Su nombre en clave es Babochka.",
      "Es muy franca y directa, pero también esconde un lado delicado en su interior.",
    ]);
  });

  it("resuelve el género del Trazacaminos (male por defecto)", () => {
    const text = "{F#Una}{M#Un} joven que embarcó en el Expreso Astral.\nDecidió viajar.";
    expect(gameTextToParagraphs(text)[0]).toBe("Un joven que embarcó en el Expreso Astral.");
    expect(gameTextToParagraphs(text, { gender: "male" })[0]).toBe(
      "Un joven que embarcó en el Expreso Astral.",
    );
    expect(gameTextToParagraphs(text, { gender: "female" })[0]).toBe(
      "Una joven que embarcó en el Expreso Astral.",
    );
  });

  it("quita las etiquetas del juego", () => {
    expect(
      gameTextToParagraphs("Miembro n.º <unbreak>83</unbreak> del <u>Círculo</u> de <color=#f29e38ff>Genios</color>."),
    ).toEqual(["Miembro n.º 83 del Círculo de Genios."]);
  });

  it("sustituye {NICKNAME} por Trazacaminos", () => {
    expect(gameTextToParagraphs("Hizo que {NICKNAME} absorbiera el Estelaron.")).toEqual([
      "Hizo que Trazacaminos absorbiera el Estelaron.",
    ]);
  });

  it("acepta \\r\\n y la secuencia literal \\\\n, y descarta párrafos vacíos", () => {
    expect(gameTextToParagraphs("Uno\r\n\r\n  Dos  \\nTres\n")).toEqual(["Uno", "Dos", "Tres"]);
  });

  it("vacío o solo saltos devuelve []", () => {
    expect(gameTextToParagraphs("")).toEqual([]);
    expect(gameTextToParagraphs("\n \r\n\n")).toEqual([]);
  });
});

describe("hasValueMarkers", () => {
  it("reconoce los marcadores de valores y no otros", () => {
    expect(hasValueMarkers("Inflige un #1[i]% del ATQ")).toBe(true);
    expect(hasValueMarkers("Aumenta #2[f1]")).toBe(true);
    expect(hasValueMarkers("{F#a}{M#o} {NICKNAME} #1")).toBe(false);
    expect(hasValueMarkers("")).toBe(false);
  });
});

describe("resolveNickname", () => {
  it("cambia todos los marcadores y conserva el resto del texto", () => {
    expect(resolveNickname("{NICKNAME} y {NICKNAME}: #1[i]% {F#a}{M#o}")).toBe(
      "Trazacaminos y Trazacaminos: #1[i]% {F#a}{M#o}",
    );
  });

  it("no toca un texto sin marcador", () => {
    expect(resolveNickname("Kafka")).toBe("Kafka");
  });
});

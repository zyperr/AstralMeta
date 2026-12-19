import { describe, expect, it } from "vitest";
import type { MaterialEnemy, MaterialEnemyForm } from "../interfaces/material.interface";
import { ENEMY_FORM_SUFFIXES, enemyBaseName, groupEnemyForms, sameEnemy } from "./enemy-forms";

const form = (over: Partial<MaterialEnemyForm> & { id: number }): MaterialEnemyForm => ({
  name: "Enemigo",
  icon: null,
  rank: "NORMAL",
  weaknesses: [],
  resistances: [],
  description: [],
  ...over,
});

describe("enemyBaseName", () => {
  it("quita los sufijos de forma, combinados o repetidos", () => {
    expect(enemyBaseName("Ascendente del Gozo: Final (error)")).toBe("Ascendente del Gozo");
    expect(enemyBaseName("Ascendente del Gozo: Inicio")).toBe("Ascendente del Gozo");
    expect(enemyBaseName("Bananadjunto (intacto)")).toBe("Bananadjunto");
    expect(enemyBaseName("X (error) (intacto)")).toBe("X");
  });

  it("ignora mayúsculas, tildes y espacios", () => {
    expect(enemyBaseName("X (Proyeccion)")).toBe("X");
    expect(enemyBaseName("X (PROYECCIÓN)")).toBe("X");
    expect(enemyBaseName("X ( Error )  ")).toBe("X");
    expect(enemyBaseName("X : final")).toBe("X");
  });

  it("quita (contaminado) y (mecánico) como formas del mismo enemigo", () => {
    expect(enemyBaseName("Skott Furioso (contaminado)")).toBe("Skott Furioso");
    expect(enemyBaseName("Héroe de la Justicia (mecánico)")).toBe("Héroe de la Justicia");
    expect(enemyBaseName("Héroe de la Justicia (mecanico)")).toBe("Héroe de la Justicia");
  });

  it("no toca otros sufijos", () => {
    expect(enemyBaseName("Skott: Unidad de Producción en Masa")).toBe(
      "Skott: Unidad de Producción en Masa",
    );
    expect(enemyBaseName("Escuadrón de Vengadores: Perro")).toBe("Escuadrón de Vengadores: Perro");
    expect(enemyBaseName("Patrulla Filonoche: Alazul")).toBe("Patrulla Filonoche: Alazul");
  });

  it("conserva el nombre si solo hay sufijos", () => {
    expect(enemyBaseName("(error)")).toBe("(error)");
  });

  it("expone los sufijos para ampliarlos", () => {
    expect(ENEMY_FORM_SUFFIXES.parenthesis).toContain("error");
    expect(ENEMY_FORM_SUFFIXES.colon).toContain("Final");
  });
});

describe("groupEnemyForms", () => {
  it("une las 7 formas de Ascendente del Gozo en una tarjeta", () => {
    const A = "https://x/ascendente.png";
    const w = ["fire", "thunder", "imaginary"] as const;
    const base = { weaknesses: [...w] };
    const result = groupEnemyForms([
      form({ ...base, id: 5023010, name: "Ascendente del Gozo", icon: A, rank: "ELITE" }),
      form({ ...base, id: 5023013, name: "Ascendente del Gozo (error)", icon: A, rank: "ELITE" }),
      form({ ...base, id: 5023012, name: "Ascendente del Gozo: Final", rank: "ELITE" }),
      form({ ...base, id: 5022020, name: "Ascendente del Gozo: Final", rank: "NORMAL" }),
      form({ ...base, id: 5023015, name: "Ascendente del Gozo: Final (error)", rank: "ELITE" }),
      form({ ...base, id: 5023011, name: "Ascendente del Gozo: Inicio", rank: "ELITE" }),
      form({ ...base, id: 5023014, name: "Ascendente del Gozo: Inicio (error)", rank: "ELITE" }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: 5022020,
      name: "Ascendente del Gozo",
      icon: A,
      rank: "ELITE",
      weaknesses: [...w],
      weaknessesVary: false,
      resistancesVary: false,
      formSets: [],
    });
    expect(result[0].ids).toEqual([5022020, 5023010, 5023011, 5023012, 5023013, 5023014, 5023015]);
    expect(result[0].ids).toHaveLength(7);
    expect(result[0].forms).toEqual([
      "Ascendente del Gozo: Final",
      "Ascendente del Gozo",
      "Ascendente del Gozo: Inicio",
      "Ascendente del Gozo (error)",
      "Ascendente del Gozo: Inicio (error)",
      "Ascendente del Gozo: Final (error)",
    ]);
  });

  it("une las formas de Maestro Plátano y marca lo que varía", () => {
    const name = "Maestro Plátano de Carismonía de la Oficina Platanoacadémica";
    const icon = "https://x/maestro.png";
    const result = groupEnemyForms([
      form({
        id: 3003013,
        name,
        icon,
        weaknesses: ["fire", "ice", "imaginary"],
        resistances: [
          { element: "physical", value: 0.2 },
          { element: "thunder", value: 0.2 },
          { element: "wind", value: 0.2 },
          { element: "quantum", value: 0.2 },
        ],
      }),
      ...[3003015, 3003016].map((id) =>
        form({
          id,
          name: id === 3003015 ? name : `${name} (intacto)`,
          icon,
          weaknesses: ["fire", "ice", "thunder", "imaginary"],
          resistances: [
            { element: "physical", value: 0.4 },
            { element: "wind", value: 0.4 },
            { element: "quantum", value: 0.4 },
          ],
        }),
      ),
    ]);
    expect(result).toHaveLength(1);
    const [card] = result;
    expect(card.name).toBe(name);
    expect(card.ids).toEqual([3003013, 3003015, 3003016]);
    expect(card.weaknesses).toEqual(["fire", "ice", "imaginary"]);
    expect(card.weaknessesVary).toBe(true);
    expect(card.resistances).toEqual([]);
    expect(card.resistancesVary).toBe(true);
    expect(card.formSets).toHaveLength(2);
    expect(card.formSets[0].forms).toEqual([name]);
    expect(card.formSets[1].forms).toEqual([name, `${name} (intacto)`]);
  });

  it("junta en un mismo set las formas con nombres distintos y los mismos datos", () => {
    const name = "Maestro";
    const icon = "https://x/m.png";
    const data = { icon, weaknesses: ["fire" as const] };
    const [card] = groupEnemyForms([
      form({ ...data, id: 1, name, weaknesses: ["ice"] }),
      form({ ...data, id: 2, name }),
      form({ ...data, id: 3, name: `${name} (intacto)` }),
    ]);
    expect(card.formSets[1].forms).toEqual([name, `${name} (intacto)`]);
  });

  it("une la forma contaminada con la normal cuando comparten icono", () => {
    const icon = "https://x/Monster_3003017.png";
    const result = groupEnemyForms([
      form({ id: 3003018, name: "Skott Furioso (contaminado)", icon }),
      form({ id: 3003017, name: "Skott Furioso", icon }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ ids: [3003017, 3003018], name: "Skott Furioso" });
  });

  it("deja separados los enemigos con sufijos de dos puntos que son distintos", () => {
    const result = groupEnemyForms([
      form({ id: 1, name: "Skott Furioso" }),
      form({ id: 2, name: "Skott: Unidad de Producción en Masa" }),
    ]);
    expect(result.map((e) => e.name)).toEqual([
      "Skott Furioso",
      "Skott: Unidad de Producción en Masa",
    ]);
  });

  it("agrupa los datos reales del dominio 114003", () => {
    const icon = (id: number) => `https://x/Monster_${id}.png`;
    const cubo = "Cubo de Basura Señorial";
    const rey = "Rey de los Héroes de pacotilla";
    const pair = (normal: number, name: string) => [
      form({ id: normal, name, icon: icon(normal) }),
      form({ id: normal + 1, name: `${name} (contaminado)`, icon: icon(normal) }),
    ];
    const result = groupEnemyForms([
      form({ id: 3002050, name: cubo, icon: icon(3002050) }),
      form({ id: 3002052, name: cubo, icon: icon(3002052) }),
      form({ id: 3002051, name: `${cubo} (proyección)`, icon: icon(3002050) }),
      form({ id: 3002053, name: `${cubo} (proyección)`, icon: icon(3002050) }),
      form({ id: 3003034, name: rey, icon: icon(3003030) }),
      form({ id: 3003044, name: rey, icon: icon(3003040) }),
      form({ id: 3003054, name: rey, icon: icon(3003050) }),
      ...pair(3002015, "Skott Celoso"),
      ...pair(3002024, "Skott Avaricioso"),
      ...pair(3003017, "Skott Furioso"),
      ...pair(3002044, "Skott Holgazán"),
    ]);
    const count = (name: string) => result.filter((e) => e.name === name).length;
    expect(count(cubo)).toBe(2);
    expect(count(rey)).toBe(3);
    for (const skott of ["Celoso", "Avaricioso", "Furioso", "Holgazán"]) {
      expect(count(`Skott ${skott}`)).toBe(1);
    }
    expect(result).toHaveLength(9);
  });

  it("crea una tarjeta por cada icono distinto y suma las formas sin icono a la de menor id", () => {
    const name = "Rey de los Héroes de pacotilla";
    const result = groupEnemyForms([
      form({ id: 30, name, icon: "https://x/c.png" }),
      form({ id: 10, name, icon: "https://x/a.png" }),
      form({ id: 20, name: `${name} (error)`, icon: "https://x/b.png" }),
      form({ id: 40, name: `${name} (error)` }),
    ]);
    expect(result).toHaveLength(3);
    expect(result.map((e) => e.icon)).toEqual(["https://x/a.png", "https://x/b.png", "https://x/c.png"]);
    expect(result.map((e) => e.ids)).toEqual([[10, 40], [20], [30]]);
    expect(result.every((e) => e.name === name)).toBe(true);
  });

  it("una forma sin debilidades no anula las del resto", () => {
    const [card] = groupEnemyForms([
      form({ id: 1, name: "Lanza", weaknesses: ["fire", "ice"] }),
      form({ id: 2, name: "Lanza (error)" }),
      form({ id: 3, name: "Lanza (intacto)", weaknesses: ["fire", "ice"] }),
    ]);
    expect(card.weaknesses).toEqual(["fire", "ice"]);
    expect(card.weaknessesVary).toBe(false);
    expect(card.formSets).toEqual([]);
  });

  it("sin ningún icono queda una sola tarjeta con icono null", () => {
    const result = groupEnemyForms([
      form({ id: 2, name: "Lanza (error)" }),
      form({ id: 1, name: "Lanza" }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 1, icon: null, ids: [1, 2], weaknesses: [] });
  });

  it("toma el rango más alto y la primera descripción no vacía", () => {
    const [card] = groupEnemyForms([
      form({ id: 1, name: "Jefe", rank: "ELITE" }),
      form({ id: 2, name: "Jefe (error)", rank: "BOSS", description: ["Texto."] }),
    ]);
    expect(card.rank).toBe("BOSS");
    expect(card.description).toEqual(["Texto."]);
  });
});

describe("sameEnemy", () => {
  const card = (name: string, ids: number[]): MaterialEnemy => ({
    ...groupEnemyForms([form({ id: ids[0], name })])[0],
    ids,
  });

  it("es true si comparten algún id", () => {
    expect(sameEnemy(card("A", [1, 2]), card("B", [2, 3]))).toBe(true);
  });

  it("es true si el nombre base es igual aunque cambie la forma", () => {
    expect(sameEnemy(card("Gorila Dulce", [1]), card("Gorila Dulce (error)", [2]))).toBe(true);
    expect(sameEnemy(card("Gorila  dulce", [1]), card("GORILA DULCE (Intacto)", [2]))).toBe(true);
  });

  it("es false si no comparten ids ni nombre base", () => {
    expect(sameEnemy(card("Skott Furioso", [1]), card("Skott: Unidad de Producción en Masa", [2]))).toBe(false);
  });
});

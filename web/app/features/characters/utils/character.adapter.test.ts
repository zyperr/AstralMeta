import { describe, expect, it } from "vitest";
import type { CharacterDetailApi, CharacterRankApi } from "../interfaces/character.interface";
import { toCharacterDetail } from "./character.adapter";

function api(extra: Partial<CharacterDetailApi> = {}): CharacterDetailApi {
  return {
    id: 1102,
    name: "Seele",
    rarity: 5,
    path: "Rogue",
    element: "Quantum",
    max_sp: 120,
    icon: "icon.png",
    preview: "preview.png",
    portrait: "portrait.png",
    promotions: [],
    skills: [],
    skill_trees: [],
    ...extra,
  };
}

describe("toCharacterDetail: intro", () => {
  it("conserva la introducción cruda", () => {
    const intro = "Primera línea.\nSegunda con <unbreak>83</unbreak>.";
    expect(toCharacterDetail(api({ intro }))?.intro).toBe(intro);
  });

  it("es null si la API no la trae", () => {
    expect(toCharacterDetail(api())?.intro).toBeNull();
    expect(toCharacterDetail(api({ intro: null }))?.intro).toBeNull();
  });

  it("es null si está vacía o solo tiene espacios", () => {
    expect(toCharacterDetail(api({ intro: "" }))?.intro).toBeNull();
    expect(toCharacterDetail(api({ intro: "  \n " }))?.intro).toBeNull();
  });
});

function rank(n: number, extra: Partial<CharacterRankApi> = {}): CharacterRankApi {
  return {
    id: 110200 + n,
    rank: n,
    name: `Eidolón ${n}`,
    desc: `Aumenta el daño un #1[i]% (${n}).`,
    params: [n * 10],
    icon: `https://example.com/1102_rank${n}.png`,
    level_up_skills: {},
    ...extra,
  };
}

describe("toCharacterDetail: eidolones", () => {
  it("es [] si la API no trae ranks", () => {
    expect(toCharacterDetail(api())?.eidolons).toEqual([]);
    expect(toCharacterDetail(api({ ranks: [] }))?.eidolons).toEqual([]);
  });

  it("ordena por rango y conserva los textos crudos", () => {
    const ranks = [rank(3), rank(1), rank(2, { name: "{F#La}{M#El} nombre" })];
    const eidolons = toCharacterDetail(api({ ranks }))?.eidolons;
    expect(eidolons?.map((e) => e.rank)).toEqual([1, 2, 3]);
    expect(eidolons?.[1]).toEqual({
      id: 110202,
      rank: 2,
      name: "{F#La}{M#El} nombre",
      desc: "Aumenta el daño un #1[i]% (2).",
      params: [20],
      icon: "https://example.com/1102_rank2.png",
    });
  });

  it("descarta rangos fuera de 1-6 y descripciones vacías", () => {
    const ranks = [
      rank(0),
      rank(7),
      rank(2, { desc: "" }),
      rank(4, { desc: "  \n " }),
      rank(5),
    ];
    expect(toCharacterDetail(api({ ranks }))?.eidolons.map((e) => e.rank)).toEqual([5]);
  });

  it("filtra los params que no son números", () => {
    const params = [1, null, "x", Number.NaN, 0.5] as unknown as number[];
    expect(toCharacterDetail(api({ ranks: [rank(1, { params })] }))?.eidolons[0].params).toEqual([
      1, 0.5,
    ]);
  });
});

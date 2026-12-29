import { describe, expect, it } from "vitest";
import type { CharacterDetailApi, CharacterRankApi } from "../interfaces/character.interface";
import {
  genderToSearch,
  parseGender,
  toCharacterCard,
  toCharacterDetail,
} from "./character.adapter";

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
    alt_icon: null,
    alt_preview: null,
    alt_portrait: null,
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

describe("toCharacterDetail: builds", () => {
  it("es null si la API no trae builds", () => {
    expect(toCharacterDetail(api())?.builds).toBeNull();
    expect(toCharacterDetail(api({ builds: null }))?.builds).toBeNull();
  });

  it("es null si las tres listas vienen vacías", () => {
    const builds = {
      basis: { level: 80, character: null, light_cone_id: null, light_cone: null },
      light_cones: [],
      relic_sets: [],
      planars: [],
    };
    expect(toCharacterDetail(api({ builds }))?.builds).toBeNull();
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

describe("toCharacterCard: usesEnergy", () => {
  it("respeta uses_energy false", () => {
    expect(toCharacterCard({ ...api(), uses_energy: false })?.usesEnergy).toBe(false);
  });

  it("respeta uses_energy true", () => {
    expect(toCharacterCard({ ...api(), uses_energy: true })?.usesEnergy).toBe(true);
  });

  it("si falta (API vieja o en caché) es true", () => {
    expect(toCharacterCard(api())?.usesEnergy).toBe(true);
  });
});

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

describe("altImages (versión femenina del Trazacaminos)", () => {
  const alt = {
    alt_icon: "alt_icon.png",
    alt_preview: "alt_preview.png",
    alt_portrait: "alt_portrait.png",
  };
  const expected = { icon: "alt_icon.png", image: "alt_preview.png", portrait: "alt_portrait.png" };

  it("toCharacterCard arma altImages con los tres campos alt_*", () => {
    expect(toCharacterCard(api(alt))?.altImages).toEqual(expected);
  });

  it("toCharacterDetail arma altImages con los tres campos alt_*", () => {
    expect(toCharacterDetail(api(alt))?.altImages).toEqual(expected);
  });

  it("es null si los alt_* son null", () => {
    expect(toCharacterCard(api())?.altImages).toBeNull();
    expect(toCharacterDetail(api())?.altImages).toBeNull();
  });

  it("es null si falta alt_preview, aunque haya los otros", () => {
    const partial = { ...alt, alt_preview: null };
    expect(toCharacterCard(api(partial))?.altImages).toBeNull();
    expect(toCharacterDetail(api({ ...alt, alt_preview: "" }))?.altImages).toBeNull();
  });

  it("usa alt_preview como respaldo de icono y retrato", () => {
    const result = toCharacterCard(api({ ...alt, alt_icon: null, alt_portrait: "" }))?.altImages;
    expect(result).toEqual({
      icon: "alt_preview.png",
      image: "alt_preview.png",
      portrait: "alt_preview.png",
    });
  });
});

describe("parseGender", () => {
  it("es male si el parámetro falta", () => {
    expect(parseGender({})).toBe("male");
    expect(parseGender({ genero: undefined })).toBe("male");
  });

  it("es female solo con \"femenino\" exacto", () => {
    expect(parseGender({ genero: "femenino" })).toBe("female");
    expect(parseGender({ genero: "masculino" })).toBe("male");
    expect(parseGender({ genero: "FEMENINO" })).toBe("male");
    expect(parseGender({ genero: "xyz" })).toBe("male");
  });

  it("si el parámetro se repite toma el primero", () => {
    expect(parseGender({ genero: ["femenino", "masculino"] })).toBe("female");
    expect(parseGender({ genero: ["masculino", "femenino"] })).toBe("male");
  });
});

describe("genderToSearch", () => {
  it("deja la URL limpia para male", () => {
    expect(genderToSearch("male")).toBe("");
  });

  it("escribe ?genero=femenino para female", () => {
    expect(genderToSearch("female")).toBe("?genero=femenino");
  });
});

describe("toCharacterDetail: rastros", () => {
  const node = (id: number) => ({
    id,
    anchor: "Point07",
    max_level: 1,
    pre_points: [],
    icon: "rastro.png",
    name: "Saqueo",
    desc: "Recupera #1[i] de energía.",
    params: [[5]],
    levels: [{ level: 0, promotion: 4, materials: [] }],
  });

  it("es null si no hay rastros", () => {
    const detail = toCharacterDetail(api());
    expect(detail?.traces).toBeNull();
    expect(detail?.enhancedTraces).toBeNull();
  });

  it("separa los rastros normales y mejorados", () => {
    const detail = toCharacterDetail(api({ skill_trees: [node(1102102), node(11102102)] }));
    expect(detail?.traces?.major.map((t) => t.id)).toEqual([1102102]);
    expect(detail?.enhancedTraces?.major.map((t) => t.id)).toEqual([11102102]);
  });
});

describe("toCharacterDetail: resumen", () => {
  it("es null si la API no lo trae", () => {
    expect(toCharacterDetail(api())?.summary).toBeNull();
    expect(toCharacterDetail(api({ summary: null }))?.summary).toBeNull();
  });

  it("rellena pros, contras y parche", () => {
    const summary = {
      pros: ["Mucho daño"],
      cons: ["Frágil"],
      patch: "3.7",
      updated_at: "2026-12-24T00:00:00.000Z",
    };
    expect(toCharacterDetail(api({ summary }))?.summary).toEqual({
      pros: ["Mucho daño"],
      cons: ["Frágil"],
      patch: "3.7",
    });
  });
});

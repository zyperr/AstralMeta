import { describe, expect, it } from "vitest";
import type {
  CharacterBuilds,
  CharacterBuildsApi,
  CharacterSummary,
  CharacterSummaryApi,
} from "../interfaces/character.interface";
import example from "./__fixtures__/builds-example.json";
import { toCharacterBuilds } from "./character.builds.adapter";
import { toCharacterSummary, toSummaryCard } from "./character.summary";

function builds(extra: Partial<CharacterBuilds> = {}): CharacterBuilds {
  const result = toCharacterBuilds(structuredClone(example) as unknown as CharacterBuildsApi);
  if (!result) throw new Error("El ejemplo debería ser válido");
  return { ...result, ...extra };
}

function summary(extra: Partial<CharacterSummary> = {}): CharacterSummary {
  return {
    pros: ["Mucho daño"],
    cons: ["Frágil"],
    patch: "3.7",
    ...extra,
  };
}

function summaryApi(extra: Partial<CharacterSummaryApi> = {}): CharacterSummaryApi {
  return {
    pros: ["Mucho daño"],
    cons: ["Frágil"],
    patch: "3.7",
    updated_at: "2026-12-24T00:00:00.000Z",
    ...extra,
  };
}

describe("toCharacterSummary", () => {
  it("convierte la respuesta de la API en el modelo", () => {
    expect(toCharacterSummary(summaryApi())).toEqual(summary());
  });

  it("es null si la API no lo trae (undefined) o viene null", () => {
    expect(toCharacterSummary(undefined)).toBeNull();
    expect(toCharacterSummary(null)).toBeNull();
  });

  it("recorta los textos y descarta los vacíos o que no son texto", () => {
    const api = summaryApi({
      pros: ["  Mucho daño \n", "", "   ", null, 5] as unknown as string[],
      cons: undefined as unknown as string[],
      patch: " 3.7 ",
    });
    expect(toCharacterSummary(api)).toEqual(summary({ cons: [] }));
  });

  it("es null si no quedan pros ni contras, aunque haya parche", () => {
    expect(toCharacterSummary(summaryApi({ pros: [" "], cons: [] }))).toBeNull();
  });

  it("deja el parche en null si está vacío o ausente", () => {
    expect(toCharacterSummary(summaryApi({ patch: "  " }))?.patch).toBeNull();
    expect(
      toCharacterSummary(summaryApi({ patch: undefined as unknown as string }))?.patch,
    ).toBeNull();
  });
});

describe("toSummaryCard", () => {
  const { lightCones, relicSets, planars } = builds();
  const cone = {
    kind: "lightCone",
    label: "Cono de luz",
    name: lightCones[0].name,
    icon: lightCones[0].icon,
    pieces: null,
  };
  const relic = {
    kind: "relicSet",
    label: "Set de reliquias",
    name: relicSets[0].name,
    icon: relicSets[0].icon,
    pieces: 4,
  };
  const planar = {
    kind: "planar",
    label: "Ornamento planetario",
    name: planars[0].name,
    icon: planars[0].icon,
    pieces: 2,
  };

  it("junta los íconos de la build principal con pros, contras y parche", () => {
    expect(toSummaryCard(builds(), summary())).toEqual({
      icons: [cone, relic, planar],
      pros: ["Mucho daño"],
      cons: ["Frágil"],
      patch: "3.7",
    });
  });

  it("con build y sin summary muestra solo los íconos, sin parche", () => {
    expect(toSummaryCard(builds(), null)).toEqual({
      icons: [cone, relic, planar],
      pros: [],
      cons: [],
      patch: null,
    });
  });

  it("con summary y sin build muestra solo los textos y el parche", () => {
    expect(toSummaryCard(null, summary())).toEqual({
      icons: [],
      pros: ["Mucho daño"],
      cons: ["Frágil"],
      patch: "3.7",
    });
  });

  it("admite solo pros o solo contras", () => {
    expect(toSummaryCard(null, summary({ cons: [] }))).toMatchObject({
      pros: ["Mucho daño"],
      cons: [],
    });
    expect(toSummaryCard(null, summary({ pros: [] }))).toMatchObject({
      pros: [],
      cons: ["Frágil"],
    });
  });

  it("omite la pieza que la build no trae", () => {
    const icons = (extra: Partial<CharacterBuilds>) =>
      toSummaryCard(builds(extra), null)?.icons;
    expect(icons({ lightCones: [] })).toEqual([relic, planar]);
    expect(icons({ relicSets: [] })).toEqual([cone, planar]);
    expect(icons({ planars: [] })).toEqual([cone, relic]);
  });

  it.each([
    ["la build es más nueva", "3.8", "3.7", "3.8"],
    ["los pros y contras son más nuevos", "3.6", "3.7", "3.7"],
    ["3.10 es posterior a 3.8 (build)", "3.10", "3.8", "3.10"],
    ["3.10 es posterior a 3.8 (resumen)", "3.8", "3.10", "3.10"],
    ["el de la build es inválido y gana el del resumen", "v9", "3.7", "3.7"],
    ["el del resumen es inválido y gana el de la build", "3.6", "v9", "3.6"],
  ])("muestra el parche más reciente: %s", (_case, buildPatch, summaryPatch, expected) => {
    const card = toSummaryCard(builds({ patch: buildPatch }), summary({ patch: summaryPatch }));
    expect(card?.patch).toBe(expected);
  });

  it("usa el parche de la build si es el único", () => {
    expect(toSummaryCard(builds({ patch: "3.8" }), null)?.patch).toBe("3.8");
    expect(toSummaryCard(builds({ patch: "3.8" }), summary({ patch: null }))?.patch).toBe("3.8");
  });

  it("usa el parche del resumen si es el único", () => {
    expect(toSummaryCard(builds({ patch: null }), summary())?.patch).toBe("3.7");
  });

  it("sin ningún parche queda en null", () => {
    expect(toSummaryCard(builds({ patch: null }), summary({ patch: null }))?.patch).toBeNull();
  });

  it("ignora el parche de una build sin piezas que mostrar", () => {
    const empty = builds({ patch: "4.0", lightCones: [], relicSets: [], planars: [] });
    expect(toSummaryCard(empty, summary())?.patch).toBe("3.7");
    expect(toSummaryCard(empty, summary({ patch: null }))?.patch).toBeNull();
  });

  it("es null si no hay íconos ni pros ni contras", () => {
    expect(toSummaryCard(null, null)).toBeNull();
    expect(toSummaryCard(builds({ lightCones: [], relicSets: [], planars: [] }), null)).toBeNull();
  });
});

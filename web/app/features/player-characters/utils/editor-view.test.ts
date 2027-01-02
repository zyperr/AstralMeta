import { describe, expect, it } from "vitest";
import { ASSET_BASE } from "../../../core/utils/assets";
import type { EditorCatalog, EditorCone, RecommendedRelics, RelicCatalog } from "../interfaces/character-editor.interface";
import { characterApi } from "./__fixtures__/player-characters";
import { AFFIXES_API, RELICS_API, SETS_API } from "./__fixtures__/relic-catalog";
import { toDraft } from "./character-draft";
import { editorHeading, expectedVersion, pickRecommendedCone, recommendationNote, slotStatus, toEditorView } from "./editor-view";
import { toPlayerCharacter } from "./player-character.adapter";
import { toRelicCatalog } from "./relic-catalog.adapter";

const relicCatalog: RelicCatalog = toRelicCatalog(RELICS_API, SETS_API, AFFIXES_API)!;
const NO_REC: RecommendedRelics = { cavern: null, planar: null, mainStats: {} };

const catalog: EditorCatalog = {
  character: {
    id: 8003,
    name: "Trazacaminos (Destrucción)",
    path: "destruction",
    apiPath: "Warrior",
    element: "physical",
    rarity: 5,
    icon: `${ASSET_BASE}icon/m.png`,
    portrait: `${ASSET_BASE}image/m.png`,
    altIcon: `${ASSET_BASE}icon/f.png`,
    altPortrait: `${ASSET_BASE}image/f.png`,
    isTrailblazer: true,
  },
  traces: [],
  eidolons: [],
  recommendedCones: [],
  recommendedRelics: NO_REC,
};
const cones: EditorCone[] = [{ id: 20001, name: "Cono uno", rarity: 4, icon: `${ASSET_BASE}icon/cone.png` }];
const draft = () => toDraft(toPlayerCharacter(characterApi({ characterId: 8003, varianteId: 8003 }))!);

describe("el personaje tal como se ve en el editor", () => {
  it("un personaje nuevo: a mano, con el arte masculino o el femenino según la variante", () => {
    const male = toEditorView({ draft: { ...draft(), variantId: 8003 }, catalog, cones, relicCatalog, stored: null });
    expect(male).toMatchObject({ id: 8003, name: "Trazacaminos (Destrucción)", source: "manual", icon: `${ASSET_BASE}icon/m.png`, portrait: `${ASSET_BASE}image/m.png`, gender: "male", path: "destruction", element: "physical" });
    const female = toEditorView({ draft: { ...draft(), variantId: 8004 }, catalog, cones, relicCatalog, stored: null });
    expect(female).toMatchObject({ gender: "female", icon: `${ASSET_BASE}icon/f.png`, portrait: `${ASSET_BASE}image/f.png` });
  });

  it("el cono sale del catálogo de la vía; uno que no está se ve como sin datos, sin inventar nombre", () => {
    const known = toEditorView({ draft: { ...draft(), lightCone: { id: 20001, level: 50, promotion: 4, superimposition: 2 } }, catalog, cones, relicCatalog, stored: null });
    expect(known.lightCone).toMatchObject({ id: 20001, noData: false, name: "Cono uno", rarity: 4, level: 50, promotion: 4, superimposition: 2 });
    const unknown = toEditorView({ draft: { ...draft(), lightCone: { id: 999, level: 80, promotion: 6, superimposition: 1 } }, catalog, cones, relicCatalog, stored: null });
    expect(unknown.lightCone).toMatchObject({ id: 999, noData: true, name: null });
  });

  it("uno ya guardado conserva su origen y sus fechas hasta que se vuelva a guardar", () => {
    const stored = toPlayerCharacter(characterApi({ origen: "enka" }))!;
    const view = toEditorView({ draft: toDraft(stored), catalog, cones, relicCatalog, stored });
    expect(view).toMatchObject({ source: "enka", createdAt: stored.createdAt, updatedAt: stored.updatedAt });
    expect(view.relics).toHaveLength(1);
  });

  it("las piezas salen del catálogo con sus valores; una que no está se ve con lo guardado y sin datos", () => {
    const stored = toPlayerCharacter(characterApi())!;
    const known = toEditorView({ draft: { ...toDraft(stored), relics: [{ slot: "BODY", id: 61083, level: 15, main: 5, subs: [] }] }, catalog, cones, relicCatalog, stored });
    expect(known.relics[0]).toMatchObject({ id: 61083, noData: false, name: "Traje del genio", rarity: 5 });
    const unknown = toEditorView({ draft: toDraft(stored), catalog, cones, relicCatalog, stored });
    expect(unknown.relics[0]).toMatchObject({ id: 61061, noData: true, name: "Camisa de cazador" });
  });
});

describe("marcas de las ranuras", () => {
  const base = draft();
  it("sin cambios, ni marca; una ranura vacía dice Vacía", () => {
    expect(slotStatus("eidolons", base, base, [])).toBeNull();
    expect(slotStatus("cone", { ...base, lightCone: null }, { ...base, lightCone: null }, [])).toBe("empty");
    expect(slotStatus("HEAD", base, base, [])).toBe("empty");
    expect(slotStatus("BODY", base, base, [])).toBeNull();
  });

  it("lo que cambió respecto de lo guardado dice Editada", () => {
    expect(slotStatus("eidolons", { ...base, eidolon: 3 }, base, [])).toBe("edited");
    expect(slotStatus("level", { ...base, level: 70 }, base, [])).toBe("edited");
    expect(slotStatus("traces", { ...base, enhancedId: 1 }, base, [])).toBe("edited");
    expect(slotStatus("cone", { ...base, lightCone: { ...base.lightCone!, superimposition: 5 } }, base, [])).toBe("edited");
    expect(slotStatus("level", base, base, [])).toBeNull();
    const relic = base.relics[0];
    expect(slotStatus("BODY", { ...base, relics: [{ ...relic, level: 12 }] }, base, [])).toBe("edited");
    expect(slotStatus("BODY", { ...base, relics: [] }, base, [])).toBe("empty");
    expect(slotStatus("HEAD", { ...base, relics: [{ ...relic, level: 12 }] }, base, [])).toBe("empty");
  });

  it("un problema manda sobre todo lo demás", () => {
    expect(slotStatus("eidolons", base, base, [{ campo: "eidolon", mensaje: "x", slot: "eidolons" }])).toBe("bad");
    expect(slotStatus("cone", { ...base, lightCone: null }, base, [{ campo: "conoDeLuz.id", mensaje: "x", slot: "cone" }])).toBe("bad");
  });
});

describe("encabezado del editor según lo guardado (JD-A-002, JD-A-003, R37)", () => {
  const saved = toPlayerCharacter(characterApi({ origen: "manual" }))!;
  const none = { coneId: null, relics: 0 };

  it("sin guardar ni nada recomendado: agregar, empieza al máximo y arranca vacío (R37)", () => {
    expect(editorHeading(null, none)).toEqual({
      isNew: true,
      eyebrow: "Agregar personaje",
      startedEmpty: true,
      intro: "Tocá una ranura para corregirla. Empezás con el personaje al máximo; los substats de las reliquias quedan vacíos para que cargues los tuyos.",
    });
    expect(editorHeading(null, { coneId: 23001, relics: 0 })).toMatchObject({ isNew: true, startedEmpty: false });
    expect(editorHeading(null, { coneId: null, relics: 2 })).toMatchObject({ isNew: true, startedEmpty: false });
  });

  it("guardado (también recién agregado): editar, sin el aviso de build recomendada ni 'al máximo'", () => {
    for (const start of [none, { coneId: 23001, relics: 6 }]) {
      expect(editorHeading(saved, start)).toEqual({
        isNew: false,
        eyebrow: "Editar personaje",
        startedEmpty: false,
        intro: "Tocá una ranura para corregirla. Ves lo que tenés guardado.",
      });
    }
  });
});

describe("cono recomendado: el mejor de su vía (L50)", () => {
  const cone = (id: number): EditorCone => ({ id, name: `Cono ${id}`, rarity: 5, icon: null });
  const recs = [
    { id: 1, priority: "S" as const, position: 1 },
    { id: 2, priority: "A" as const, position: 1 },
    { id: 3, priority: "A" as const, position: 2 },
    { id: 4, priority: "B" as const, position: 1 },
  ];

  it("toma el primero por prioridad y posición entre los que están en el catálogo de su vía", () => {
    expect(pickRecommendedCone(recs, [cone(1), cone(2)])).toEqual({ id: 1, priority: "S", position: 1 });
    // El S es de otra vía: baja al mejor A, después al B.
    expect(pickRecommendedCone(recs, [cone(3), cone(2), cone(4)])).toEqual({ id: 2, priority: "A", position: 1 });
    expect(pickRecommendedCone(recs, [cone(4)])).toEqual({ id: 4, priority: "B", position: 1 });
  });

  it("si ninguno es de su vía, no hay (y arranca sin cono, R37)", () => {
    expect(pickRecommendedCone(recs, [cone(9)])).toBeNull();
    expect(pickRecommendedCone([], [cone(1)])).toBeNull();
  });
});

describe("qué build recomendada se usó (L37, L48)", () => {
  const rec: RecommendedRelics = {
    cavern: { setId: 108, name: "Genio de las estrellas relucientes", priority: "S" },
    planar: { setId: 309, name: "Arena rutilante", priority: "A" },
    mainStats: {},
  };

  it("dice el cono, los sets y qué opción se tomó, y que los substats quedan vacíos", () => {
    const note = recommendationNote({ cone: { name: "En la noche", priority: "A" }, recommended: rec, filled: ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT"] });
    expect(note).toBe(
      "Empezás con la build recomendada de AstralMeta: el cono En la noche (prioridad A), el set Genio de las estrellas relucientes (prioridad S) y el ornamento Arena rutilante (prioridad A). Si hay varias opciones, tomamos la de mayor prioridad y la primera de su lista. Los substats quedan vacíos: cargá los tuyos.",
    );
  });

  it("las ranuras sin stat principal recomendado quedan vacías y se dice cuáles", () => {
    const note = recommendationNote({ cone: null, recommended: rec, filled: ["HEAD", "HAND", "NECK"] })!;
    expect(note).toContain("el set Genio");
    expect(note).toContain("Torso, Pies y Cuerda quedan vacías: no tienen stat principal recomendado.");
  });

  it("con cono pero sin sets lo dice; sin nada recomendado no hay nota", () => {
    expect(recommendationNote({ cone: { name: "En la noche", priority: "B" }, recommended: NO_REC, filled: [] })).toBe(
      "Empezás con el cono recomendado, En la noche (prioridad B). Este personaje todavía no tiene sets recomendados en AstralMeta, así que empieza sin reliquias.",
    );
    expect(recommendationNote({ cone: null, recommended: NO_REC, filled: [] })).toBeNull();
  });
});

describe("versión que espera el guardado (JD-B-001)", () => {
  it("sin guardar es null; guardado, su actualizadoEn; sin fecha no se compara", () => {
    const saved = toPlayerCharacter(characterApi({ actualizadoEn: "2027-01-10T12:00:00.123Z" }))!;
    expect(expectedVersion(null)).toEqual({ versionEsperada: null });
    expect(expectedVersion(saved)).toEqual({ versionEsperada: "2027-01-10T12:00:00.123Z" });
    expect(expectedVersion({ ...saved, updatedAt: null })).toEqual({});
  });
});

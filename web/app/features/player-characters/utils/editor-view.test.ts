import { describe, expect, it } from "vitest";
import { ASSET_BASE } from "../../../core/utils/assets";
import type { EditorCatalog, EditorCone } from "../interfaces/character-editor.interface";
import { characterApi } from "./__fixtures__/player-characters";
import { toDraft } from "./character-draft";
import { editorHeading, expectedVersion, slotStatus, toEditorView } from "./editor-view";
import { toPlayerCharacter } from "./player-character.adapter";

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
  recommendedConeId: null,
};
const cones: EditorCone[] = [{ id: 20001, name: "Cono uno", rarity: 4, icon: `${ASSET_BASE}icon/cone.png` }];
const draft = () => toDraft(toPlayerCharacter(characterApi({ characterId: 8003, varianteId: 8003 }))!);

describe("el personaje tal como se ve en el editor", () => {
  it("un personaje nuevo: a mano, con el arte masculino o el femenino según la variante", () => {
    const male = toEditorView({ draft: { ...draft(), variantId: 8003 }, catalog, cones, stored: null });
    expect(male).toMatchObject({ id: 8003, name: "Trazacaminos (Destrucción)", source: "manual", icon: `${ASSET_BASE}icon/m.png`, portrait: `${ASSET_BASE}image/m.png`, gender: "male", path: "destruction", element: "physical" });
    const female = toEditorView({ draft: { ...draft(), variantId: 8004 }, catalog, cones, stored: null });
    expect(female).toMatchObject({ gender: "female", icon: `${ASSET_BASE}icon/f.png`, portrait: `${ASSET_BASE}image/f.png` });
  });

  it("el cono sale del catálogo de la vía; uno que no está se ve como sin datos, sin inventar nombre", () => {
    const known = toEditorView({ draft: { ...draft(), lightCone: { id: 20001, level: 50, promotion: 4, superimposition: 2 } }, catalog, cones, stored: null });
    expect(known.lightCone).toMatchObject({ id: 20001, noData: false, name: "Cono uno", rarity: 4, level: 50, promotion: 4, superimposition: 2 });
    const unknown = toEditorView({ draft: { ...draft(), lightCone: { id: 999, level: 80, promotion: 6, superimposition: 1 } }, catalog, cones, stored: null });
    expect(unknown.lightCone).toMatchObject({ id: 999, noData: true, name: null });
  });

  it("uno ya guardado conserva su origen y sus fechas hasta que se vuelva a guardar", () => {
    const stored = toPlayerCharacter(characterApi({ origen: "enka" }))!;
    const view = toEditorView({ draft: toDraft(stored), catalog, cones, stored });
    expect(view).toMatchObject({ source: "enka", createdAt: stored.createdAt, updatedAt: stored.updatedAt });
    expect(view.relics).toHaveLength(1);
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
  });

  it("un problema manda sobre todo lo demás", () => {
    expect(slotStatus("eidolons", base, base, [{ campo: "eidolon", mensaje: "x", slot: "eidolons" }])).toBe("bad");
    expect(slotStatus("cone", { ...base, lightCone: null }, base, [{ campo: "conoDeLuz.id", mensaje: "x", slot: "cone" }])).toBe("bad");
  });
});

describe("encabezado del editor según lo guardado (JD-A-002, JD-A-003)", () => {
  const saved = toPlayerCharacter(characterApi({ origen: "manual" }))!;

  it("sin guardar: agregar, el aviso de que empieza al máximo y, sin cono recomendado de su vía, que arranca vacío", () => {
    expect(editorHeading(null, null)).toEqual({
      isNew: true,
      eyebrow: "Agregar personaje",
      startedEmpty: true,
      intro: "Tocá una ranura para corregirla. Empezás con el personaje al máximo; las reliquias todavía no se pueden editar acá: se guardan tal cual las tenés.",
    });
    expect(editorHeading(null, 23001)).toMatchObject({ isNew: true, startedEmpty: false });
  });

  it("guardado (también recién agregado): editar, sin el aviso de build recomendada ni 'al máximo'", () => {
    for (const recommended of [null, 23001]) {
      expect(editorHeading(saved, recommended)).toEqual({
        isNew: false,
        eyebrow: "Editar personaje",
        startedEmpty: false,
        intro: "Tocá una ranura para corregirla. Ves lo que tenés guardado; las reliquias todavía no se pueden editar acá: se guardan tal cual las tenés.",
      });
    }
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

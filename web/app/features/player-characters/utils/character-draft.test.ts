import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CharacterDraft, DraftContext, DraftRelic, EditorState, RecommendedRelics, RelicCatalog } from "../interfaces/character-editor.interface";
import { characterApi, relicApi } from "./__fixtures__/player-characters";
import { AFFIXES_API, RELICS_API, SETS_API } from "./__fixtures__/relic-catalog";
import { toRelicCatalog } from "./relic-catalog.adapter";
import { maxTraces, versionNodes, type RuleNode } from "./build-rules";
import {
  draftBlockers,
  draftDefaultVariant,
  initialDraft,
  copyRelicSet,
  isDraftDirty,
  pendingTrim,
  reduceDraft,
  toDraft,
  toPutBody,
} from "./character-draft";
import { toPlayerCharacter } from "./player-character.adapter";

const fixture = (name: string) =>
  JSON.parse(readFileSync(new URL(`../../../../../backend/test/fixtures/${name}`, import.meta.url), "utf8"));

const shared = fixture("build-rules.cases.json");
const NODES: RuleNode[] = shared.catalogo.arboles["1001"].map(
  (n: { id: number; max_level: number; pre_points: number[]; levels: RuleNode["levels"] }) => ({
    id: n.id,
    maxLevel: n.max_level,
    preIds: n.pre_points,
    levels: n.levels,
  }),
);
const RELIC_CATALOG: RelicCatalog = toRelicCatalog(RELICS_API, SETS_API, AFFIXES_API)!;
const RECOMMENDED: RecommendedRelics = {
  cavern: { setId: 108, name: "Genio de las estrellas relucientes", priority: "S" },
  planar: { setId: 309, name: "Arena rutilante", priority: "S" },
  mainStats: { BODY: ["CriticalDamageBase"], NECK: ["QuantumAddedRatio"] },
};
const CTX: DraftContext = { characterId: 1001, nodes: NODES };
const RCTX: DraftContext = { ...CTX, relicCatalog: RELIC_CATALOG, recommended: RECOMMENDED };
const BASE = versionNodes(NODES, 1001, false);

const state = (over: Partial<CharacterDraft> = {}): EditorState => ({
  draft: { ...initialDraft({ ...CTX, variantId: 1001, enhanced: false, coneId: 20001 }), ...over },
  trimmed: [],
});
const run = (start: EditorState, ...actions: Parameters<typeof reduceDraft>[1][]) =>
  actions.reduce((current, action) => reduceDraft(current, action, CTX), start);
const traceIds = (s: EditorState) => s.draft.traces.map((t) => t.pointId);

describe("cargar y guardar sin editar: el personaje queda equivalente (punto 2)", () => {
  const rounds: { characterId: number; vista: unknown; cuerpo: unknown }[] = fixture("enka-showcase.ida-y-vuelta.json");

  it("la respuesta de ejemplo de Enka trae los 8 personajes, con Trazacaminos y versión mejorada", () => {
    expect(rounds).toHaveLength(8);
    expect(rounds.some((r) => (r.cuerpo as { mejoradoId: number | null }).mejoradoId === 1)).toBe(true);
    expect(rounds.some((r) => r.characterId === 8005)).toBe(true);
  });

  it.each(rounds.map((r) => [r.characterId, r] as const))("el personaje %i vuelve igual", (_id, round) => {
    const character = toPlayerCharacter(round.vista);
    expect(character).not.toBeNull();
    expect(toPutBody(toDraft(character!))).toEqual(round.cuerpo);
    // Con sus piezas en el catálogo, nada bloquea el guardado.
    const known: RelicCatalog = {
      ...RELIC_CATALOG,
      pieces: character!.relics.map((r) => ({ id: r.id, setId: 1, slot: r.slot, rarity: 5, maxLevel: 15, mainGroup: null, subGroup: null, name: "x", icon: null })),
    };
    expect(draftBlockers(toDraft(character!), known)).toEqual([]);
  });

  it("un personaje con reliquias, cono y trazas de los fixtures de la web también", () => {
    const character = toPlayerCharacter(characterApi())!;
    const body = toPutBody(toDraft(character));
    expect(body).toEqual({
      nivel: 80,
      ascension: 6,
      eidolon: 1,
      mejoradoId: null,
      varianteId: 1102,
      trazas: [{ pointId: 1102001, nivel: 6 }, { pointId: 1102101, nivel: 1 }],
      conoDeLuz: { id: 23001, nivel: 80, ascension: 6, superposicion: 1 },
      reliquias: [
        {
          ranura: "BODY",
          id: 61061,
          nivel: 15,
          principal: 1,
          substats: [{ afijoId: 1, cantidad: 2, mejoras: 1 }, { afijoId: 2, cantidad: 1, mejoras: 0 }],
        },
      ],
    });
  });

  it("sin cono y sin reliquias manda null y una lista vacía; una traza en nivel 0 no se manda", () => {
    const character = toPlayerCharacter(characterApi({ conoDeLuz: null, reliquias: [], trazas: [{ pointId: 1102101, nivel: 0 }, { pointId: 1102001, nivel: 2 }] }))!;
    const body = toPutBody(toDraft(character));
    expect(body.conoDeLuz).toBeNull();
    expect(body.reliquias).toEqual([]);
    expect(body.trazas).toEqual([{ pointId: 1102001, nivel: 2 }]);
  });

  it("recién cargado no tiene cambios", () => {
    const draft = toDraft(toPlayerCharacter(characterApi())!);
    expect(isDraftDirty(draft, draft)).toBe(false);
    expect(isDraftDirty({ ...draft, eidolon: 2 }, draft)).toBe(true);
  });
});

describe("piezas que no se pueden mandar tal cual (punto 1)", () => {
  const withRelic = (over: Parameters<typeof relicApi>[0]) =>
    toDraft(toPlayerCharacter(characterApi({ reliquias: [relicApi(over)] }))!);

  it("una pieza que el catálogo no tiene bloquea el guardado y dice cuál es", () => {
    const blockers = draftBlockers(withRelic({ sinDatos: true, nombre: null }), RELIC_CATALOG);
    expect(blockers).toHaveLength(1);
    expect(blockers[0]).toMatchObject({ campo: "reliquias.BODY.id" });
    expect(blockers[0].mensaje).toContain("Torso");
    expect(blockers[0].mensaje).toContain("61061");
  });

  it("las piezas del catálogo no bloquean (sus stats los revisan las reglas)", () => {
    expect(draftBlockers(withRelic({ id: 61083 }), RELIC_CATALOG)).toEqual([]);
  });

  it("el borrador de una pieza guardada: id, nivel, principal y substats con sus pasos", () => {
    expect(withRelic({}).relics).toEqual([
      { slot: "BODY", id: 61061, level: 15, main: 1, subs: [{ affixId: 1, count: 2, steps: 1 }, { affixId: 2, count: 1, steps: 0 }] },
    ]);
  });
});

describe("personaje nuevo (R37, R40)", () => {
  it("nivel 80, ascensión 6, Eidolón 0, trazas al máximo y el cono recomendado", () => {
    const { draft } = state();
    expect(draft).toMatchObject({ level: 80, promotion: 6, eidolon: 0, enhancedId: null, relics: [] });
    expect(draft.traces).toEqual(maxTraces(BASE, 80, 6));
    expect(draft.lightCone).toEqual({ id: 20001, level: 80, promotion: 6, superimposition: 1 });
  });

  it("sin cono recomendado arranca sin cono", () => {
    expect(initialDraft({ ...CTX, variantId: 1001, enhanced: false, coneId: null }).lightCone).toBeNull();
  });

  it("con la versión mejorada prendida usa los nodos mejorados", () => {
    const draft = initialDraft({ ...CTX, variantId: 1001, enhanced: true, coneId: null });
    expect(draft.enhancedId).toBe(1);
    expect(draft.traces.map((t) => t.pointId)).toEqual([11001001, 11001101, 11001201]);
  });

  it("el Trazacaminos toma el sexo de otro guardado, o el masculino", () => {
    const saved = (variantId: number, name = "Trazacaminos (Armonía)") =>
      toPlayerCharacter(characterApi({ characterId: 8005, varianteId: variantId, nombre: name, via: "Shaman" }))!;
    expect(draftDefaultVariant(8003, [])).toBe(8003);
    expect(draftDefaultVariant(8003, [saved(8006)])).toBe(8004);
    expect(draftDefaultVariant(8003, [saved(8005)])).toBe(8003);
    expect(draftDefaultVariant(8003, [toPlayerCharacter(characterApi({ varianteId: 1102 }))!])).toBe(8003);
  });
});

describe("nivel y ascensión", () => {
  it("el nivel se ajusta al rango 1-80 y la ascensión a la que admite", () => {
    expect(run(state(), { type: "level", level: 95 }).draft.level).toBe(80);
    expect(run(state(), { type: "level", level: 0 }).draft.level).toBe(1);
    expect(run(state(), { type: "level", level: Number.NaN })).toEqual(state());
    const low = run(state(), { type: "level", level: 15 }).draft;
    expect([low.level, low.promotion]).toEqual([15, 0]);
  });

  it("un nivel compartido conserva la ascensión si la admite y deja elegir la otra", () => {
    const at70 = run(state(), { type: "level", level: 70 }).draft;
    expect([at70.level, at70.promotion]).toEqual([70, 6]);
    expect(run(state(), { type: "level", level: 70 }, { type: "promotion", promotion: 5 }).draft.promotion).toBe(5);
    expect(run(state(), { type: "level", level: 70 }, { type: "promotion", promotion: 4 }).draft.promotion).toBe(6);
    expect(run(state(), { type: "level", level: 20 }).draft.promotion).toBe(1);
  });

  it("bajar el nivel recorta las trazas que ya no se alcanzan y deja el aviso", () => {
    const next = run(state(), { type: "level", level: 40 }, { type: "promotion", promotion: 2 });
    expect(next.draft.traces).toEqual(maxTraces(BASE, 40, 2));
    expect(next.trimmed.length).toBeGreaterThan(0);
    expect(pendingTrim(next, BASE)).toHaveLength(next.trimmed.length);
  });

  it("un solo salto a 70 recorta solo lo que pide más nivel (no pasa por 7)", () => {
    const direct = run(state(), { type: "level", level: 70 });
    expect(direct.draft.traces).toEqual(maxTraces(BASE, 70, 6));
    expect(direct.trimmed).toEqual([{ pointId: 1001202, was: 1 }]);
  });

  it("el aviso dura mientras falte lo recortado: volver a subir el nivel no lo borra, recuperar las trazas sí", () => {
    const lowered = run(state(), { type: "level", level: 40 });
    expect(pendingTrim(lowered, BASE).length).toBeGreaterThan(0);
    // Todavía no se alcanzan con 50: sigue.
    const stillLow = run(lowered, { type: "level", level: 50 });
    expect(pendingTrim(stillLow, BASE).length).toBeGreaterThan(0);
    // De vuelta a 80 siguen apagadas: sin el aviso se perderían sin que se note.
    const back = run(lowered, { type: "level", level: 80 });
    expect(pendingTrim(back, BASE)).toEqual(lowered.trimmed);
    // Todas al máximo las devuelve.
    expect(pendingTrim(run(back, { type: "traces-max" }), BASE)).toEqual([]);
  });

  it("recortar dos veces conserva el nivel más alto que tenía", () => {
    const twice = run(state(), { type: "level", level: 60 }, { type: "level", level: 30 });
    const skill = twice.trimmed.find((c) => c.pointId === 1001001);
    expect(skill?.was).toBe(6);
  });
});

describe("Eidolones, versión y Trazacaminos", () => {
  it("tocar un Eidolón lo activa con los anteriores; tocar el último activo lo baja", () => {
    expect(run(state(), { type: "eidolon", rank: 3 }).draft.eidolon).toBe(3);
    expect(run(state(), { type: "eidolon", rank: 3 }, { type: "eidolon", rank: 3 }).draft.eidolon).toBe(2);
    expect(run(state(), { type: "eidolon", rank: 4 }, { type: "eidolon", rank: 2 }).draft.eidolon).toBe(2);
    expect(run(state(), { type: "eidolon", rank: 7 }).draft.eidolon).toBe(0);
  });

  it("la variante solo admite el mismo id o el par siguiente", () => {
    expect(run(state(), { type: "variant", variantId: 1002 }).draft.variantId).toBe(1002);
    expect(run(state(), { type: "variant", variantId: 1003 }).draft.variantId).toBe(1001);
  });

  it("la versión mejorada pasa las trazas a los nodos equivalentes y vuelve", () => {
    const enhanced = run(state(), { type: "enhanced", value: true });
    expect(enhanced.draft.enhancedId).toBe(1);
    expect(traceIds(enhanced)).toEqual([11001001, 11001101, 11001201]);
    expect(enhanced.draft.traces[0].level).toBe(6);
    const back = run(enhanced, { type: "enhanced", value: false });
    expect(back.draft.enhancedId).toBeNull();
    expect(traceIds(back)).toEqual([1001001, 1001101, 1001201]);
  });

  it("sin nodos mejorados no hay versión mejorada", () => {
    const plain: DraftContext = { characterId: 1001, nodes: BASE };
    const start = state();
    expect(reduceDraft(start, { type: "enhanced", value: true }, plain)).toBe(start);
  });
});

describe("trazas", () => {
  it("tocar una activa la apaga con las que dependen de ella", () => {
    const next = run(state(), { type: "trace-toggle", pointId: 1001101 });
    expect(traceIds(next)).not.toContain(1001101);
    expect(traceIds(next)).not.toContain(1001201);
    expect(traceIds(next)).not.toContain(1001202);
    expect(traceIds(next)).toContain(1001102);
  });

  it("tocar una apagada la activa con sus previas", () => {
    const off = run(state(), { type: "trace-toggle", pointId: 1001101 });
    expect(traceIds(run(off, { type: "trace-toggle", pointId: 1001201 }))).toEqual(expect.arrayContaining([1001101, 1001201]));
  });

  it("una bloqueada no se activa", () => {
    const low = run(state(), { type: "level", level: 30 }, { type: "promotion", promotion: 1 });
    expect(run(low, { type: "trace-toggle", pointId: 1001102 })).toEqual(low);
  });

  it("las iniciales no se apagan: solo bajan de nivel", () => {
    const start = state();
    expect(run(start, { type: "trace-toggle", pointId: 1001001 })).toBe(start);
    expect(run(start, { type: "trace-level", pointId: 1001001, level: 1 }).draft.traces[0]).toEqual({ pointId: 1001001, level: 1 });
    expect(run(start, { type: "trace-level", pointId: 1001001, level: 99 }).draft.traces[0].level).toBe(6);
    expect(run(start, { type: "trace-level", pointId: 1001001, level: 0 }).draft.traces[0].level).toBe(1);
  });

  it("un nivel de habilidad no pasa de lo que alcanza la ascensión", () => {
    const low = run(state(), { type: "level", level: 40 }, { type: "promotion", promotion: 2 });
    expect(run(low, { type: "trace-level", pointId: 1001001, level: 6 }).draft.traces.find((t) => t.pointId === 1001001)?.level).toBe(2);
  });

  it("todas al máximo", () => {
    const low = run(state(), { type: "trace-toggle", pointId: 1001101 }, { type: "trace-level", pointId: 1001001, level: 1 });
    expect(run(low, { type: "traces-max" }).draft.traces).toEqual(maxTraces(BASE, 80, 6));
  });
});

describe("cono de luz", () => {
  it("elegir uno nuevo arranca en 80, ascensión 6 y S1; cambiar conserva lo cargado", () => {
    const none = run(state(), { type: "cone-remove" });
    expect(none.draft.lightCone).toBeNull();
    expect(run(none, { type: "cone-set", coneId: 20003 }).draft.lightCone).toEqual({ id: 20003, level: 80, promotion: 6, superimposition: 1 });
    const edited = run(state(), { type: "cone-level", level: 50 }, { type: "cone-superimposition", value: 3 });
    expect(run(edited, { type: "cone-set", coneId: 20003 }).draft.lightCone).toEqual({ id: 20003, level: 50, promotion: 4, superimposition: 3 });
  });

  it("nivel, ascensión y superposición respetan sus rangos", () => {
    const at = (level: number) => run(state(), { type: "cone-level", level }).draft.lightCone!;
    expect(at(99).level).toBe(80);
    expect(at(0).level).toBe(1);
    expect([at(20).level, at(20).promotion]).toEqual([20, 1]);
    expect(run(state(), { type: "cone-level", level: 20 }, { type: "cone-promotion", promotion: 0 }).draft.lightCone!.promotion).toBe(0);
    expect(run(state(), { type: "cone-promotion", promotion: 2 }).draft.lightCone!.promotion).toBe(6);
    expect(run(state(), { type: "cone-superimposition", value: 5 }).draft.lightCone!.superimposition).toBe(5);
    expect(run(state(), { type: "cone-superimposition", value: 6 }).draft.lightCone!.superimposition).toBe(1);
  });

  it("sin cono, los cambios de nivel no inventan uno", () => {
    const none = run(state(), { type: "cone-remove" });
    expect(run(none, { type: "cone-level", level: 10 }).draft.lightCone).toBeNull();
  });
});

describe("cambios sin guardar", () => {
  it("el cuerpo de lo guardado es la referencia", () => {
    const saved = state().draft;
    expect(isDraftDirty(saved, saved)).toBe(false);
    expect(isDraftDirty(run(state(), { type: "eidolon", rank: 1 }).draft, saved)).toBe(true);
    expect(isDraftDirty(run(state(), { type: "eidolon", rank: 1 }, { type: "eidolon", rank: 1 }).draft, saved)).toBe(false);
  });
});

describe("reliquias: build recomendada, set, rareza, nivel y substats (T10b)", () => {
  const relicRun = (start: EditorState, ...actions: Parameters<typeof reduceDraft>[1][]) =>
    actions.reduce((current, action) => reduceDraft(current, action, RCTX), start);
  const empty = (): EditorState => ({ draft: { ...state().draft, relics: [] }, trimmed: [] });
  const bodyOf = (s: EditorState) => s.draft.relics.find((r) => r.slot === "BODY");

  it("con la build recomendada arranca con sus reliquias (L37, L48)", () => {
    const relics: DraftRelic[] = [{ slot: "BODY", id: 61083, level: 15, main: 5, subs: [] }];
    expect(initialDraft({ ...CTX, variantId: 1001, enhanced: false, coneId: 20001, relics }).relics).toEqual(relics);
    expect(initialDraft({ ...CTX, variantId: 1001, enhanced: false, coneId: 20001 }).relics).toEqual([]);
  });

  it("elegir un set en una ranura vacía crea la pieza: rareza 5, nivel al tope, principal recomendado, sin substats", () => {
    const next = relicRun(empty(), { type: "relic-set", slot: "BODY", setId: 108 });
    expect(bodyOf(next)).toEqual({ slot: "BODY", id: 61083, level: 15, main: 5, subs: [] });
  });

  it("las piezas quedan en el orden de las ranuras", () => {
    const next = relicRun(empty(), { type: "relic-set", slot: "NECK", setId: 309 }, { type: "relic-set", slot: "HEAD", setId: 108 });
    expect(next.draft.relics.map((r) => r.slot)).toEqual(["HEAD", "NECK"]);
  });

  it("un set planar no va en una ranura de caverna ni al revés", () => {
    const start = empty();
    expect(relicRun(start, { type: "relic-set", slot: "BODY", setId: 309 })).toBe(start);
    expect(relicRun(start, { type: "relic-set", slot: "NECK", setId: 108 })).toBe(start);
  });

  it("nivel de la pieza con el tope de su rareza", () => {
    const base = relicRun(empty(), { type: "relic-set", slot: "BODY", setId: 108 });
    expect(bodyOf(relicRun(base, { type: "relic-level", slot: "BODY", level: 99 }))?.level).toBe(15);
    expect(bodyOf(relicRun(base, { type: "relic-level", slot: "BODY", level: -3 }))?.level).toBe(0);
    expect(bodyOf(relicRun(base, { type: "relic-level", slot: "BODY", level: 9 }))?.level).toBe(9);
  });

  it("el principal solo entre los de esa pieza", () => {
    const base = relicRun(empty(), { type: "relic-set", slot: "BODY", setId: 108 });
    expect(bodyOf(relicRun(base, { type: "relic-main", slot: "BODY", affixId: 4 }))?.main).toBe(4);
    expect(relicRun(base, { type: "relic-main", slot: "BODY", affixId: 99 })).toBe(base);
  });

  it("substats: hasta 4, sin repetir y sin el principal; + y - recorren valores posibles; Mejoras 0 a 5", () => {
    let s = relicRun(empty(), { type: "relic-set", slot: "BODY", setId: 108 });
    s = relicRun(s, { type: "relic-sub", slot: "BODY", index: 0, affixId: 8 });
    expect(bodyOf(s)?.subs).toEqual([{ affixId: 8, count: 1, steps: 0 }]);
    // Repetido, o el mismo que el principal (Daño CRIT): no se agrega.
    expect(relicRun(s, { type: "relic-sub", slot: "BODY", index: 1, affixId: 8 })).toBe(s);
    expect(relicRun(s, { type: "relic-sub", slot: "BODY", index: 1, affixId: 9 })).toBe(s);
    s = relicRun(s, { type: "relic-sub-step", slot: "BODY", index: 0, delta: 1 }, { type: "relic-sub-step", slot: "BODY", index: 0, delta: 1 });
    expect(bodyOf(s)?.subs[0]).toEqual({ affixId: 8, count: 1, steps: 2 });
    s = relicRun(s, { type: "relic-sub-upgrades", slot: "BODY", index: 0, upgrades: 2 });
    expect(bodyOf(s)?.subs[0]).toEqual({ affixId: 8, count: 3, steps: 6 });
    for (const affixId of [7, 1, 2]) s = relicRun(s, { type: "relic-sub", slot: "BODY", index: 9, affixId });
    expect(bodyOf(s)?.subs.map((x) => x.affixId)).toEqual([8, 7, 1, 2]);
    expect(relicRun(s, { type: "relic-sub", slot: "BODY", index: 4, affixId: 3 })).toBe(s);
    // Cambiar el stat de un substat conserva sus mejoras.
    const swapped = relicRun(s, { type: "relic-sub", slot: "BODY", index: 0, affixId: 10 });
    expect(bodyOf(swapped)?.subs[0]).toEqual({ affixId: 10, count: 3, steps: 6 });
    expect(bodyOf(relicRun(s, { type: "relic-sub-remove", slot: "BODY", index: 1 }))?.subs.map((x) => x.affixId)).toEqual([8, 1, 2]);
  });

  it("+ y Re Pág frenan en el tope de mejoras de la pieza; - y Av Pág siempre bajan (L50)", () => {
    // Una pieza de 5 estrellas a +0 no admite mejoras: a +3 admite 0 (4 apariciones iniciales + 1); a +15, 5.
    let s = relicRun(empty(), { type: "relic-set", slot: "BODY", setId: 108 }, { type: "relic-level", slot: "BODY", level: 3 });
    s = relicRun(s, { type: "relic-sub", slot: "BODY", index: 0, affixId: 8 });
    // Nivel 3: total 5 apariciones, 4 substats, 1 mejora.
    s = relicRun(s, { type: "relic-sub-upgrades", slot: "BODY", index: 0, upgrades: 4 });
    expect(bodyOf(s)?.subs[0].count).toBe(2);
    const jumped = relicRun(s, { type: "relic-sub-jump", slot: "BODY", index: 0, delta: 1 });
    expect(jumped).toBe(s);
    // + dentro de la misma cantidad sí; el que cruza a la siguiente no.
    let walk = s;
    for (let i = 0; i < 10; i += 1) walk = relicRun(walk, { type: "relic-sub-step", slot: "BODY", index: 0, delta: 1 });
    expect(bodyOf(walk)?.subs[0]).toEqual({ affixId: 8, count: 2, steps: 4 });
    // Sube el nivel: hay margen y ahora sigue.
    const more = relicRun(walk, { type: "relic-level", slot: "BODY", level: 6 }, { type: "relic-sub-step", slot: "BODY", index: 0, delta: 1 });
    expect(bodyOf(more)?.subs[0]).toEqual({ affixId: 8, count: 3, steps: 0 });
    const down = relicRun(more, { type: "relic-sub-jump", slot: "BODY", index: 0, delta: -1 });
    expect(bodyOf(down)?.subs[0].count).toBe(2);
  });

  it("una pieza ya pasada del tope (por ejemplo la del servidor o una recortada) no sube pero siempre baja", () => {
    const over: DraftRelic = { slot: "BODY", id: 61083, level: 15, main: 5, subs: [{ affixId: 8, count: 5, steps: 0 }, { affixId: 7, count: 3, steps: 0 }] };
    const s: EditorState = { draft: { ...state().draft, relics: [over] }, trimmed: [] };
    expect(relicRun(s, { type: "relic-sub-step", slot: "BODY", index: 0, delta: 1 }).draft.relics[0].subs[0]).toMatchObject({ count: 5, steps: 1 });
    expect(relicRun(s, { type: "relic-sub-upgrades", slot: "BODY", index: 0, upgrades: 5 }).draft.relics[0].subs[0].count).toBe(5);
    expect(relicRun(s, { type: "relic-sub-step", slot: "BODY", index: 0, delta: -1 }).draft.relics[0].subs[0].count).toBe(4);
    expect(relicRun(s, { type: "relic-sub-jump", slot: "BODY", index: 0, delta: -1 }).draft.relics[0].subs[0].count).toBe(4);
  });

  it("cambiar la rareza recorta y deja el aviso; cambiar el set o quitar la pieza lo borra", () => {
    let s = relicRun(empty(), { type: "relic-set", slot: "BODY", setId: 108 }, { type: "relic-sub", slot: "BODY", index: 0, affixId: 8 });
    s = relicRun(s, { type: "relic-sub-upgrades", slot: "BODY", index: 0, upgrades: 4 });
    const lower = relicRun(s, { type: "relic-rarity", slot: "BODY", rarity: 4 });
    expect(bodyOf(lower)).toMatchObject({ id: 51083, level: 12 });
    expect(lower.relicTrims?.BODY).toEqual({ rarity: 4, level: { from: 15, to: 12 }, subs: 0, upgrades: 1, main: false });
    expect(relicRun(lower, { type: "relic-sub-step", slot: "BODY", index: 0, delta: 1 }).relicTrims?.BODY).toBeDefined();
    expect(relicRun(lower, { type: "relic-set", slot: "BODY", setId: 101 }).relicTrims?.BODY).toBeUndefined();
    expect(relicRun(lower, { type: "relic-remove", slot: "BODY" }).relicTrims?.BODY).toBeUndefined();
  });

  it("quitar, restaurar la recomendada y copiar otra pieza (independiente, R41)", () => {
    const full = relicRun(empty(), { type: "relic-set", slot: "BODY", setId: 101 });
    const removed = relicRun(full, { type: "relic-remove", slot: "BODY" });
    expect(bodyOf(removed)).toBeUndefined();
    expect(bodyOf(relicRun(full, { type: "relic-recommended", slot: "BODY" }))).toEqual({ slot: "BODY", id: 61083, level: 15, main: 5, subs: [] });
    const source: DraftRelic = { slot: "BODY", id: 61083, level: 12, main: 4, subs: [{ affixId: 9, count: 2, steps: 1 }] };
    const copied = relicRun(removed, { type: "relic-copy", slot: "BODY", relic: source });
    expect(bodyOf(copied)).toEqual(source);
    expect(bodyOf(copied)?.subs[0]).not.toBe(source.subs[0]);
    expect(relicRun(removed, { type: "relic-copy", slot: "HEAD", relic: source })).toBe(removed);
  });

  it("sin catálogo de reliquias las acciones no hacen nada", () => {
    const start = empty();
    expect(reduceDraft(start, { type: "relic-set", slot: "BODY", setId: 108 }, CTX)).toBe(start);
  });

  it("lo editado va en el cuerpo del PUT, con los pasos como `mejoras`", () => {
    const s = relicRun(empty(), { type: "relic-set", slot: "BODY", setId: 108 }, { type: "relic-sub", slot: "BODY", index: 0, affixId: 8 });
    const edited = relicRun(s, { type: "relic-sub-step", slot: "BODY", index: 0, delta: 1 });
    expect(toPutBody(edited.draft).reliquias).toEqual([{ ranura: "BODY", id: 61083, nivel: 15, principal: 5, substats: [{ afijoId: 8, cantidad: 1, mejoras: 1 }] }]);
    expect(isDraftDirty(edited.draft, s.draft)).toBe(true);
  });
});

describe("copiar el set completo de otro personaje (S5, Diseño T13)", () => {
  const piece = (slot: DraftRelic["slot"], id: number, main: number, subs: DraftRelic["subs"] = []): DraftRelic => ({ slot, id, level: 15, main, subs });
  const source: DraftRelic[] = [
    piece("HEAD", 61081, 1, [{ affixId: 8, count: 2, steps: 1 }]),
    piece("BODY", 61083, 4, [{ affixId: 9, count: 1, steps: 0 }]),
    piece("NECK", 63095, 1),
  ];
  const mine: DraftRelic[] = [piece("HEAD", 61081, 1), piece("HAND", 61082, 1), piece("BODY", 61013, 5)];
  const start = (): EditorState => ({ ...state({ relics: mine }), relicTrims: { BODY: { rarity: 4, level: null, subs: 1, upgrades: 0, main: false } } });

  it("copia todas las piezas que el otro tiene y deja como estaban las ranuras que no tiene", () => {
    const { state: next, plan } = copyRelicSet(start(), source, RELIC_CATALOG);
    expect(next.draft.relics.map((r) => [r.slot, r.id])).toEqual([["HEAD", 61081], ["HAND", 61082], ["BODY", 61083], ["NECK", 63095]]);
    expect(next.draft.relics.find((r) => r.slot === "HAND")).toBe(mine[1]);
    expect(next.draft.relics.find((r) => r.slot === "BODY")?.subs).toEqual([{ affixId: 9, count: 1, steps: 0 }]);
    expect(plan.copied).toEqual(["HEAD", "BODY", "NECK"]);
    expect(plan.kept).toEqual(["HAND", "FOOT", "OBJECT"].filter((slot) => !plan.copied.includes(slot as never)));
  });

  it("son copias independientes: cambiar el borrador no toca al otro personaje", () => {
    const { state: next } = copyRelicSet(start(), source, RELIC_CATALOG);
    const head = next.draft.relics.find((r) => r.slot === "HEAD")!;
    expect(head).not.toBe(source[0]);
    expect(head.subs[0]).not.toBe(source[0].subs[0]);
  });

  it("dice cuáles piezas ya puestas se reemplazan (las iguales no cuentan) y cuáles ranuras estaban vacías", () => {
    const { plan } = copyRelicSet(start(), source, RELIC_CATALOG);
    // HEAD: mismo id, nivel y principal pero con substats distintos: se reemplaza. BODY: otra pieza. NECK: estaba vacía.
    expect(plan.replaced).toEqual(["HEAD", "BODY"]);
    expect(plan.added).toEqual(["NECK"]);
    const same = copyRelicSet(state({ relics: [source[0]] }), [source[0]], RELIC_CATALOG);
    expect(same.plan.replaced).toEqual([]);
    expect(same.plan.copied).toEqual([]);
    expect(same.state.draft.relics).toEqual([source[0]]);
  });

  it("es un solo cambio del borrador: limpia el aviso de rareza de lo copiado y conserva el de lo demás", () => {
    const { state: next } = copyRelicSet({ ...start(), relicTrims: { BODY: { rarity: 4, level: null, subs: 1, upgrades: 0, main: false }, HAND: { rarity: 4, level: null, subs: 1, upgrades: 0, main: false } } }, source, RELIC_CATALOG);
    expect(next.relicTrims).toEqual({ HAND: { rarity: 4, level: null, subs: 1, upgrades: 0, main: false } });
  });

  it("una pieza que el catálogo no tiene no se copia: se avisa y se deja la que estaba", () => {
    const { state: next, plan } = copyRelicSet(start(), [piece("HEAD", 999999, 1), source[1]], RELIC_CATALOG);
    expect(plan.unusable).toEqual(["HEAD"]);
    expect(plan.copied).toEqual(["BODY"]);
    expect(next.draft.relics.find((r) => r.slot === "HEAD")).toBe(mine[0]);
  });

  it("sin nada que copiar devuelve el mismo estado, y lo copiado va al cuerpo del PUT y cuenta como cambio", () => {
    const s = start();
    expect(copyRelicSet(s, [], RELIC_CATALOG).state).toBe(s);
    const { state: next } = copyRelicSet(s, source, RELIC_CATALOG);
    expect(isDraftDirty(next.draft, s.draft)).toBe(true);
    expect(toPutBody(next.draft).reliquias.map((r) => r.ranura)).toEqual(["HEAD", "HAND", "BODY", "NECK"]);
  });
});

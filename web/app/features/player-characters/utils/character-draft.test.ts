import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CharacterDraft, DraftContext, EditorState } from "../interfaces/character-editor.interface";
import { characterApi, relicApi } from "./__fixtures__/player-characters";
import { maxTraces, versionNodes, type RuleNode } from "./build-rules";
import {
  draftBlockers,
  draftDefaultVariant,
  initialDraft,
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
const CTX: DraftContext = { characterId: 1001, nodes: NODES };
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
    expect(draftBlockers(toDraft(character!))).toEqual([]);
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

  it("una pieza sin datos bloquea el guardado y dice cuál es", () => {
    const blockers = draftBlockers(withRelic({ sinDatos: true, nombre: null }));
    expect(blockers).toHaveLength(1);
    expect(blockers[0]).toMatchObject({ campo: "reliquias.BODY.id" });
    expect(blockers[0].mensaje).toContain("Torso");
    expect(blockers[0].mensaje).toContain("61061");
  });

  it("un stat principal o un substat sin datos también", () => {
    const relic = relicApi();
    const main = draftBlockers(withRelic({ principal: { ...relic.principal, sinDatos: true } }));
    expect(main.map((b) => b.campo)).toEqual(["reliquias.BODY.principal"]);
    const sub = draftBlockers(withRelic({ substats: [{ ...relic.substats[0], sinDatos: true }] }));
    expect(sub.map((b) => b.campo)).toEqual(["reliquias.BODY.substats.1"]);
  });

  it("las piezas con datos no bloquean", () => {
    expect(draftBlockers(withRelic({}))).toEqual([]);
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

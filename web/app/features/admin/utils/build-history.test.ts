import { describe, expect, it } from "vitest";
import {
  clearHistory,
  createHistory,
  historySize,
  pushHistory,
  redoHistory,
  undoHistory,
  type History,
} from "../../../core/utils/history";
import type { BuildDraft, BuildItem } from "../interfaces/build-draft.interface";
import { moveItemTo, removeItems, restoreDraft, setItemNote, setItemPriority, setItemsPriority } from "./build-draft";

const item = (id: number, priority: BuildItem["priority"], note = ""): BuildItem => ({
  id,
  name: `Ítem ${id}`,
  icon: `icon/${id}.png`,
  priority,
  note,
});

const LONG_NOTE = "n".repeat(280);

/** Una build llena: 30 ítems entre las tres secciones, cada uno con una nota de 280 caracteres. */
function fullBuild(): BuildDraft {
  const list = (base: number) =>
    Array.from({ length: 10 }, (_, index) => item(base + index, (["S", "A", "B"] as const)[index % 3], LONG_NOTE));
  return {
    patch: "3.2",
    items: { light_cone: list(100), relic_set: list(200), planar: list(300) },
    mainStats: { BODY: [], FOOT: [], NECK: [], OBJECT: [] },
  };
}

describe("el historial guarda referencias a borradores inmutables", () => {
  it("la entrada guarda el borrador de antes tal cual, no una copia", () => {
    const before = fullBuild();
    const after = setItemPriority(before, "light_cone", 100, "B");
    const history = pushHistory(createHistory<BuildDraft>(), before, "pasar a B");
    expect(history.past[0].state).toBe(before);
    expect(undoHistory(history, after)!.state).toBe(before);
    expect(redoHistory(undoHistory(history, after)!.history, before)!.state).toBe(after);
  });

  it("entradas seguidas comparten por referencia lo que no cambió: listas e ítems", () => {
    const base = fullBuild();
    const one = setItemPriority(base, "light_cone", 100, "B");
    const two = setItemNote(one, "relic_set", 200, "otra");
    let history = createHistory<BuildDraft>();
    history = pushHistory(history, base, "uno");
    history = pushHistory(history, one, "dos");
    const [first, second] = history.past.map((entry) => entry.state);
    // El cambio tocó conos: sets y ornamentos son la misma lista en las dos entradas.
    expect(second.items.relic_set).toBe(first.items.relic_set);
    expect(second.items.planar).toBe(first.items.planar);
    expect(second.items.light_cone).not.toBe(first.items.light_cone);
    // Dentro de la lista cambiada, los ítems que no se tocaron son los mismos objetos.
    const untouched = first.items.light_cone.filter((entry) => entry.id !== 100);
    for (const entry of untouched) expect(second.items.light_cone.find((other) => other.id === entry.id)).toBe(entry);
    // Y el estado actual (two) también comparte con la última entrada.
    expect(two.items.planar).toBe(second.items.planar);
    expect(two.items.light_cone).toBe(second.items.light_cone);
    expect(two.mainStats).toBe(second.mainStats);
  });

  it("mover o quitar tampoco copian los ítems que no cambian", () => {
    const base = fullBuild();
    const moved = moveItemTo(base, "planar", 309, { priority: "S", index: 0 });
    const removed = removeItems(moved, "planar", [300]);
    const bulk = setItemsPriority(removed, "relic_set", [200, 201], "B");
    for (const next of [moved, removed, bulk]) {
      expect(next.items.light_cone).toBe(base.items.light_cone);
    }
    expect(removed.items.planar.find((entry) => entry.id === 301)).toBe(base.items.planar.find((entry) => entry.id === 301));
  });

  it("deshacer conserva el parche de ahora y reutiliza las listas de la entrada", () => {
    const before = fullBuild();
    const after = { ...setItemPriority(before, "light_cone", 100, "B"), patch: "3.3" };
    const restored = restoreDraft(after, before);
    expect(restored.patch).toBe("3.3");
    expect(restored.items).toBe(before.items);
  });
});

describe("memoria: el tope se mantiene tras muchos cambios, deshacer y rehacer", () => {
  it("nunca pasa de 50 entradas entre las dos pilas con una build llena", () => {
    let draft = fullBuild();
    let history: History<BuildDraft> = createHistory();
    const kinds = ["light_cone", "relic_set", "planar"] as const;
    let seed = 7;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let step = 0; step < 1500; step++) {
      const roll = random();
      if (roll < 0.6) {
        const kind = kinds[step % 3];
        const target = draft.items[kind][step % draft.items[kind].length];
        const next =
          step % 2 === 0
            ? setItemPriority(draft, kind, target.id, (["S", "A", "B"] as const)[(step + 1) % 3])
            : setItemNote(draft, kind, target.id, `${LONG_NOTE}${step}`);
        if (next !== draft) {
          history = pushHistory(history, draft, `cambio ${step}`);
          draft = next;
        }
      } else if (roll < 0.8) {
        const result = undoHistory(history, draft);
        if (result) {
          history = result.history;
          draft = result.state;
        }
      } else {
        const result = redoHistory(history, draft);
        if (result) {
          history = result.history;
          draft = result.state;
        }
      }
      expect(historySize(history)).toBeLessThanOrEqual(50);
    }
  });

  it("vaciar suelta todas las referencias", () => {
    let history: History<BuildDraft> = createHistory();
    const base = fullBuild();
    history = pushHistory(history, base, "a");
    history = undoHistory(history, setItemPriority(base, "light_cone", 100, "B"))!.history;
    history = clearHistory(history);
    expect(history.past).toHaveLength(0);
    expect(history.future).toHaveLength(0);
  });
});

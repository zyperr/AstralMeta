import { describe, expect, it } from "vitest";
import {
  beginEra,
  clearHistory,
  createHistory,
  dropBeforeEra,
  HISTORY_LIMIT,
  historySize,
  peekHistory,
  peekRedo,
  pushHistory,
  redoHistory,
  undoHistory,
  type History,
} from "./history";

/** Aplica cambios como lo haría quien usa el historial: guarda el estado de antes de cada uno. */
function pushAll(history: History<number>, steps: readonly [state: number, label: string, key?: string][]) {
  return steps.reduce((current, [state, label, key]) => pushHistory(current, state, label, { key }), history);
}

/** Deshace todo lo que se pueda desde `current` y devuelve lo que fue saliendo. */
function undoAll(history: History<number>, current: number) {
  const seen: { state: number; label: string }[] = [];
  let at = current;
  for (let result = undoHistory(history, at); result; result = undoHistory(history, at)) {
    seen.push({ state: result.state, label: result.label });
    history = result.history;
    at = result.state;
  }
  return { history, seen, at };
}

describe("deshacer (LIFO)", () => {
  it("empieza vacío: no hay nada que deshacer ni rehacer", () => {
    const history = createHistory<number>();
    expect(historySize(history)).toBe(0);
    expect(peekHistory(history)).toBeNull();
    expect(peekRedo(history)).toBeNull();
    expect(undoHistory(history, 0)).toBeNull();
    expect(redoHistory(history, 0)).toBeNull();
  });

  it("saca siempre la última entrada: último en entrar, primero en salir", () => {
    const history = pushAll(createHistory<number>(), [
      [0, "sumar 1"],
      [1, "sumar 2"],
      [3, "sumar 3"],
    ]);
    expect(peekHistory(history)).toEqual({ label: "sumar 3" });
    const { seen, at } = undoAll(history, 6);
    expect(seen).toEqual([
      { state: 3, label: "sumar 3" },
      { state: 1, label: "sumar 2" },
      { state: 0, label: "sumar 1" },
    ]);
    expect(at).toBe(0);
  });

  it("no modifica el historial anterior (cada operación devuelve uno nuevo)", () => {
    const base = pushAll(createHistory<number>(), [[0, "a"]]);
    const next = pushHistory(base, 1, "b");
    const undone = undoHistory(next, 2)!;
    expect(historySize(base)).toBe(1);
    expect(historySize(next)).toBe(2);
    expect(historySize(undone.history)).toBe(2);
    expect(base.past).toHaveLength(1);
    expect(undone.history.past).toHaveLength(1);
  });

  it("guarda el estado tal cual, sin copiarlo", () => {
    const state = { items: [1, 2] };
    const history = pushHistory(createHistory<typeof state>(), state, "editar");
    expect(undoHistory(history, { items: [1] })!.state).toBe(state);
  });
});

describe("rehacer", () => {
  const two = pushAll(createHistory<number>(), [
    [0, "sumar 1"],
    [1, "sumar 2"],
  ]);

  it("rehacer devuelve lo que se había deshecho, en orden inverso", () => {
    const first = undoHistory(two, 3)!;
    const second = undoHistory(first.history, first.state)!;
    expect(second.state).toBe(0);
    expect(peekRedo(second.history)).toEqual({ label: "sumar 1" });
    const redo1 = redoHistory(second.history, second.state)!;
    expect(redo1).toMatchObject({ state: 1, label: "sumar 1" });
    const redo2 = redoHistory(redo1.history, redo1.state)!;
    expect(redo2).toMatchObject({ state: 3, label: "sumar 2" });
    expect(redoHistory(redo2.history, redo2.state)).toBeNull();
  });

  it("deshacer y rehacer devuelven exactamente los mismos objetos, sin copias", () => {
    const after = { n: 2 };
    const before = { n: 1 };
    const history = pushHistory(createHistory<{ n: number }>(), before, "cambiar");
    const undone = undoHistory(history, after)!;
    expect(undone.state).toBe(before);
    const redone = redoHistory(undone.history, before)!;
    expect(redone.state).toBe(after);
  });

  it("cada entrada dice qué es en los dos sentidos: deshacer y rehacer usan la misma descripción", () => {
    const undone = undoHistory(two, 3)!;
    expect(undone.label).toBe("sumar 2");
    expect(peekRedo(undone.history)).toEqual({ label: "sumar 2" });
    const redone = redoHistory(undone.history, undone.state)!;
    expect(redone.label).toBe("sumar 2");
    expect(peekHistory(redone.history)).toEqual({ label: "sumar 2" });
  });

  it("un cambio nuevo vacía lo que había para rehacer", () => {
    const undone = undoHistory(two, 3)!;
    expect(peekRedo(undone.history)).not.toBeNull();
    const changed = pushHistory(undone.history, undone.state, "otra cosa");
    expect(peekRedo(changed)).toBeNull();
    expect(changed.future).toHaveLength(0);
    expect(redoHistory(changed, 9)).toBeNull();
  });

  it("también lo vacía un cambio que se junta con otro por la clave", () => {
    let history = pushAll(createHistory<number>(), [[0, "nota", "k"]]);
    const undone = undoHistory(history, 1)!;
    history = pushHistory(undone.history, 0, "nota", { key: "k" });
    history = pushHistory(history, 0, "nota", { key: "k" });
    expect(peekRedo(history)).toBeNull();
  });

  it("al deshacer o rehacer la entrada pierde su clave: lo que se escriba después no se junta con ella", () => {
    let history = pushAll(createHistory<number>(), [[0, "nota", "k"]]);
    const undone = undoHistory(history, 1)!;
    const redone = redoHistory(undone.history, undone.state)!;
    history = pushHistory(redone.history, 1, "nota", { key: "k" });
    expect(historySize(history)).toBe(2);
  });

  it("rehacer sin nada para rehacer no cambia nada", () => {
    expect(redoHistory(two, 3)).toBeNull();
    expect(historySize(two)).toBe(2);
  });
});

describe("tope de 50 entradas entre las dos pilas", () => {
  it("el tope es de 50", () => {
    expect(HISTORY_LIMIT).toBe(50);
  });

  it("al pasar el tope se descarta la más vieja y se conservan las 50 últimas", () => {
    let history = createHistory<number>();
    for (let step = 0; step < 60; step++) history = pushHistory(history, step, `paso ${step}`);
    expect(historySize(history)).toBe(50);
    const { seen } = undoAll(history, 60);
    expect(seen).toHaveLength(50);
    expect(seen[0].state).toBe(59);
    expect(seen.at(-1)!.state).toBe(10);
  });

  it("deshacer no agrega entradas: el total de las dos pilas se mantiene", () => {
    let history = createHistory<number>();
    for (let step = 0; step < 60; step++) history = pushHistory(history, step, "x");
    let at = 60;
    for (let count = 0; count < 20; count++) {
      const result = undoHistory(history, at)!;
      history = result.history;
      at = result.state;
    }
    expect(history.past).toHaveLength(30);
    expect(history.future).toHaveLength(20);
    expect(historySize(history)).toBe(50);
  });

  it("después de deshacer, un cambio nuevo vacía lo rehacible y el total vuelve a ser pasado + 1", () => {
    let history = createHistory<number>();
    for (let step = 0; step < 50; step++) history = pushHistory(history, step, "x");
    let at = 50;
    for (let count = 0; count < 10; count++) {
      const result = undoHistory(history, at)!;
      history = result.history;
      at = result.state;
    }
    history = pushHistory(history, at, "nuevo");
    expect(history.future).toHaveLength(0);
    expect(historySize(history)).toBe(41);
  });

  it("no pasa nunca de 50 tras miles de cambios, deshacer y rehacer mezclados", () => {
    let history = createHistory<number>();
    let at = 0;
    let seed = 12345;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let step = 0; step < 3000; step++) {
      const roll = random();
      if (roll < 0.55) {
        history = pushHistory(history, at, `cambio ${step}`, random() < 0.3 ? { key: `k${step % 3}` } : {});
        at += 1;
      } else if (roll < 0.8) {
        const result = undoHistory(history, at);
        if (result) {
          history = result.history;
          at = result.state;
        }
      } else {
        const result = redoHistory(history, at);
        if (result) {
          history = result.history;
          at = result.state;
        }
      }
      expect(historySize(history)).toBeLessThanOrEqual(50);
    }
  });

  it("acepta otro tope", () => {
    let history = createHistory<number>();
    for (let step = 0; step < 5; step++) history = pushHistory(history, step, "x", { limit: 3 });
    expect(historySize(history)).toBe(3);
    expect(undoHistory(history, 5)!.state).toBe(4);
  });
});

describe("entradas con la misma clave", () => {
  it("las seguidas se juntan en una sola y deshacer vuelve al estado de antes de la primera", () => {
    const history = pushAll(createHistory<number>(), [
      [0, "nota de A", "nota:A"],
      [1, "nota de A", "nota:A"],
      [2, "nota de A", "nota:A"],
    ]);
    expect(historySize(history)).toBe(1);
    expect(undoHistory(history, 3)).toMatchObject({ state: 0, label: "nota de A" });
  });

  it("una entrada de otra clave, o sin clave, corta la racha", () => {
    const history = pushAll(createHistory<number>(), [
      [0, "nota de A", "nota:A"],
      [1, "quitar B"],
      [2, "nota de A", "nota:A"],
    ]);
    expect(historySize(history)).toBe(3);
  });

  it("sin clave nunca se juntan, aunque el texto sea igual", () => {
    const history = pushAll(createHistory<number>(), [
      [0, "subir"],
      [1, "subir"],
    ]);
    expect(historySize(history)).toBe(2);
  });

  it("al juntar se queda el texto de la última", () => {
    const history = pushAll(createHistory<number>(), [
      [0, "nota de A", "k"],
      [1, "nota de A (editada)", "k"],
    ]);
    expect(peekHistory(history)).toEqual({ label: "nota de A (editada)" });
  });

  it("juntar no agrega entradas, así que no empuja fuera a las viejas al tope", () => {
    let history = createHistory<number>();
    for (let step = 0; step < 49; step++) history = pushHistory(history, step, "x");
    for (let step = 0; step < 20; step++) history = pushHistory(history, 100 + step, "nota", { key: "k" });
    expect(historySize(history)).toBe(50);
    expect(undoHistory(history, 999)!.state).toBe(100);
  });
});

describe("vaciar", () => {
  it("deja las dos pilas sin entradas", () => {
    const undone = undoHistory(pushAll(createHistory<number>(), [[0, "a"], [1, "b"]]), 2)!;
    expect(historySize(undone.history)).toBe(2);
    const history = clearHistory(undone.history);
    expect(historySize(history)).toBe(0);
    expect(history.past).toHaveLength(0);
    expect(history.future).toHaveLength(0);
    expect(undoHistory(history, 0)).toBeNull();
    expect(redoHistory(history, 0)).toBeNull();
  });

  it("después de vaciar, una clave vieja no se junta con lo nuevo", () => {
    let history = pushAll(createHistory<number>(), [[0, "nota", "k"]]);
    history = clearHistory(history);
    history = pushHistory(history, 1, "nota", { key: "k" });
    expect(historySize(history)).toBe(1);
  });
});

describe("eras (lo que pasa si se sigue editando mientras algo se envía), en las dos pilas", () => {
  it("beginEra marca un corte: lo anterior queda de una era y lo siguiente de otra", () => {
    let history = pushAll(createHistory<number>(), [[0, "antes 1"], [1, "antes 2"]]);
    history = beginEra(history);
    history = pushHistory(history, 2, "después");
    expect(historySize(history)).toBe(3);
    expect(dropBeforeEra(history, history.era).past.map((entry) => entry.label)).toEqual(["después"]);
  });

  it("dropBeforeEra sin nada posterior deja el historial vacío", () => {
    let history = pushAll(createHistory<number>(), [[0, "a"], [1, "b"]]);
    history = beginEra(history);
    expect(historySize(dropBeforeEra(history, history.era))).toBe(0);
  });

  it("también descarta lo rehacible anterior al corte, que ya no describe lo publicado", () => {
    let history = pushAll(createHistory<number>(), [[0, "a"], [1, "b"]]);
    history = undoHistory(history, 2)!.history; // "b" queda para rehacer
    expect(peekRedo(history)).toEqual({ label: "b" });
    history = beginEra(history);
    expect(peekRedo(dropBeforeEra(history, history.era))).toBeNull();
    expect(historySize(dropBeforeEra(history, history.era))).toBe(0);
  });

  it("conserva lo rehacible que se deshizo después del corte", () => {
    let history = pushAll(createHistory<number>(), [[0, "a"]]);
    history = beginEra(history);
    history = pushAll(history, [[10, "c"], [11, "d"]]);
    const undone = undoHistory(history, 12)!; // "d" queda para rehacer, ya de esta era
    const kept = dropBeforeEra(undone.history, undone.history.era);
    expect(kept.past.map((entry) => entry.label)).toEqual(["c"]);
    expect(kept.future.map((entry) => entry.label)).toEqual(["d"]);
    const redone = redoHistory(kept, undone.state)!;
    expect(redone.state).toBe(12);
  });

  it("una entrada nueva no se junta con una de antes del corte, aunque tengan la misma clave", () => {
    let history = pushAll(createHistory<number>(), [[0, "nota", "k"]]);
    history = beginEra(history);
    history = pushHistory(history, 1, "nota", { key: "k" });
    expect(historySize(history)).toBe(2);
    const after = dropBeforeEra(history, history.era);
    expect(historySize(after)).toBe(1);
    expect(undoHistory(after, 2)!.state).toBe(1);
  });

  it("lo que se conserva sigue deshaciéndose en orden, hasta el estado del corte", () => {
    let history = pushAll(createHistory<number>(), [[0, "a"]]);
    history = beginEra(history);
    history = pushAll(history, [[10, "c"], [11, "d"]]);
    history = dropBeforeEra(history, history.era);
    const { seen } = undoAll(history, 12);
    expect(seen.map((entry) => entry.state)).toEqual([11, 10]);
  });

  it("vaciar conserva la era, para que un corte abierto siga valiendo", () => {
    let history = beginEra(createHistory<number>());
    const era = history.era;
    history = clearHistory(history);
    history = pushHistory(history, 1, "x");
    expect(historySize(dropBeforeEra(history, era))).toBe(1);
  });
});

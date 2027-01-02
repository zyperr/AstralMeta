import { describe, expect, it } from "vitest";
import {
  addLabel,
  moveLabel,
  noteLabel,
  priorityLabel,
  redoDoneText,
  removeLabel,
  statLabel,
  undoDoneText,
  undoOverflowText,
} from "./build-labels";

const cones = { plural: "conos de luz", singular: "cono de luz" };

describe("descripciones de lo que se deshace", () => {
  it("agregar dice cuántos y de qué", () => {
    expect(addLabel(3, cones)).toBe("agregar 3 conos de luz");
    expect(addLabel(1, cones)).toBe("agregar 1 cono de luz");
  });

  it("quitar dice el nombre si es uno y la cantidad si son varios", () => {
    expect(removeLabel([{ name: "Risita burlona" }], cones)).toBe("quitar Risita burlona");
    expect(removeLabel([{ name: "A" }, { name: "B" }, { name: "C" }], cones)).toBe("quitar 3 conos de luz");
  });

  it("cambiar prioridad dice el nombre si es uno y la cantidad si son varios", () => {
    expect(priorityLabel([{ name: "Risita burlona" }], "S")).toBe("pasar Risita burlona a S");
    expect(priorityLabel([{ name: "A" }, { name: "B" }], "B")).toBe("pasar 2 a B");
  });

  it("mover y nota llevan el nombre", () => {
    expect(moveLabel("Risita burlona")).toBe("mover Risita burlona");
    expect(noteLabel("Risita burlona")).toBe("nota de Risita burlona");
  });

  it("estadística principal lleva su nombre y si se agrega o se quita", () => {
    expect(statLabel("Prob. de golpe crítico", true)).toBe("agregar estadística Prob. de golpe crítico");
    expect(statLabel("Prob. de golpe crítico", false)).toBe("quitar estadística Prob. de golpe crítico");
  });
});

describe("avisos al deshacer", () => {
  it("confirma lo que se deshizo", () => {
    expect(undoDoneText("pasar 2 a B")).toBe("Deshiciste: pasar 2 a B.");
  });

  it("confirma lo que se rehízo", () => {
    expect(redoDoneText("pasar 2 a B")).toBe("Rehiciste: pasar 2 a B.");
  });

  it("avisa cuánto se pasa del tope junto con lo marcado", () => {
    expect(undoOverflowText(1)).toBe(
      "Con lo que tenés marcado te pasás por 1 del tope de 30. Desmarcá 1 o quitá recomendaciones antes de agregar.",
    );
    expect(undoOverflowText(4)).toContain("te pasás por 4 del tope de 30");
  });
});

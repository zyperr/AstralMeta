import { describe, expect, it } from "vitest";
import { SKILL_ID_DIGITS, splitByVersion, TREE_NODE_ID_DIGITS } from "./character.versions";

const items = (...ids: number[]) => ids.map((id) => ({ id }));

describe("splitByVersion", () => {
  it("con 3 dígitos separa normal, mejorado y desconocido conservando el orden", () => {
    const nodes = items(1005102, 11005101, 9999101, 1005101, 11005001, 1006101);
    expect(splitByVersion(1005, nodes, TREE_NODE_ID_DIGITS)).toEqual({
      normal: items(1005102, 1005101),
      enhanced: items(11005101, 11005001),
      unknown: items(9999101, 1006101),
    });
  });

  it("con 2 dígitos usa el mismo criterio", () => {
    const skills = items(1110202, 110201, 110301, 1110201);
    expect(splitByVersion(1102, skills, SKILL_ID_DIGITS)).toEqual({
      normal: items(110201),
      enhanced: items(1110202, 1110201),
      unknown: items(110301),
    });
  });

  it("un id con otra cantidad de dígitos es de prefijo desconocido", () => {
    expect(splitByVersion(1005, items(100501, 1005), TREE_NODE_ID_DIGITS).unknown).toEqual(items(100501, 1005));
  });
});

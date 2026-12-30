import { describe, expect, it } from "vitest";
import { buildTraceTree } from "./trace-tree";
import type { CatalogTrace } from "../interfaces/player-character.interface";

const node = (id: number, anchor: number, preIds: number[] = [], over: Partial<CatalogTrace> = {}): CatalogTrace => ({
  id,
  anchor,
  preIds,
  maxLevel: anchor <= 4 ? 6 : 1,
  name: null,
  desc: null,
  params: [],
  icon: null,
  requiredPromotion: 0,
  properties: [],
  ...over,
});

// Árbol de Seele según la maqueta (L7): 5 habilidades, 3 mayores y 10 menores.
const SEELE: CatalogTrace[] = [
  node(1102001, 1),
  node(1102002, 2),
  node(1102003, 3),
  node(1102004, 4),
  node(1102007, 5),
  node(1102101, 6, [], { requiredPromotion: 2 }),
  node(1102102, 7, [], { requiredPromotion: 4 }),
  node(1102103, 8, [], { requiredPromotion: 6 }),
  node(1102201, 9),
  node(1102202, 10, [1102101], { requiredPromotion: 2 }),
  node(1102203, 11, [1102202], { requiredPromotion: 3 }),
  node(1102204, 12, [1102201]),
  node(1102205, 13, [1102102], { requiredPromotion: 4 }),
  node(1102206, 14, [1102205], { requiredPromotion: 5 }),
  node(1102207, 15, [1102204]),
  node(1102208, 16, [1102103], { requiredPromotion: 6 }),
  node(1102209, 17, [1102208], { requiredPromotion: 6 }),
  node(1102210, 18, [1102208], { requiredPromotion: 6 }),
];

const at = (tree: ReturnType<typeof buildTraceTree>, id: number) => {
  const n = tree.nodes.find((item) => item.id === id);
  return n ? [n.col, n.row] : null;
};

describe("buildTraceTree: posiciones", () => {
  const tree = buildTraceTree(SEELE, [], 6);

  it("las habilidades van arriba, y la técnica en la quinta columna", () => {
    expect([1102001, 1102002, 1102003, 1102004, 1102007].map((id) => at(tree, id))).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ]);
  });

  it("los rastros mayores abren la segunda fila y la cadena de la técnica cuelga de su columna", () => {
    expect([1102101, 1102102, 1102103, 1102201].map((id) => at(tree, id))).toEqual([
      [0, 1],
      [1, 1],
      [2, 1],
      [4, 1],
    ]);
  });

  it("cada menor queda debajo de su requisito; el segundo hijo pasa a la columna siguiente", () => {
    expect(
      [1102202, 1102203, 1102204, 1102205, 1102206, 1102207, 1102208, 1102209, 1102210].map((id) => at(tree, id)),
    ).toEqual([
      [0, 2],
      [0, 3],
      [4, 2],
      [1, 2],
      [1, 3],
      [4, 3],
      [2, 2],
      [2, 3],
      [3, 3],
    ]);
  });

  it("las aristas siguen los requisitos y el tamaño sale de las posiciones", () => {
    expect(tree.edges).toContainEqual({ from: 1102101, to: 1102202 });
    expect(tree.edges).toHaveLength(9);
    expect(tree.cols).toBe(5);
    expect(tree.rows).toBe(4);
  });

  it("dos nodos nunca comparten celda", () => {
    const cells = tree.nodes.map((n) => `${n.col},${n.row}`);
    expect(new Set(cells).size).toBe(cells.length);
  });

  it("un requisito que no está en el catálogo no rompe el árbol", () => {
    const broken = buildTraceTree([node(1, 1), node(2, 9, [999])], [], 6);
    expect(broken.nodes.find((n) => n.id === 2)).toMatchObject({ row: 1 });
  });
});

describe("buildTraceTree: estados de lo guardado", () => {
  it("las habilidades llevan el nivel guardado", () => {
    const tree = buildTraceTree(SEELE, [{ pointId: 1102001, level: 6 }, { pointId: 1102002, level: 10 }], 6);
    expect(tree.nodes.find((n) => n.id === 1102001)).toMatchObject({ kind: "skill", level: 6, maxLevel: 6, state: "active" });
    expect(tree.nodes.find((n) => n.id === 1102003)).toMatchObject({ kind: "skill", level: null, state: "off" });
  });

  it("un rastro presente está activo; uno ausente está apagado", () => {
    const tree = buildTraceTree(SEELE, [{ pointId: 1102101, level: 1 }], 6);
    expect(tree.nodes.find((n) => n.id === 1102101)).toMatchObject({ kind: "major", state: "active" });
    expect(tree.nodes.find((n) => n.id === 1102102)).toMatchObject({ kind: "major", state: "off" });
  });

  it("sin la ascensión necesaria está bloqueado", () => {
    const tree = buildTraceTree(SEELE, [], 2);
    expect(tree.nodes.find((n) => n.id === 1102102)?.state).toBe("locked");
    expect(tree.nodes.find((n) => n.id === 1102101)?.state).toBe("off");
  });

  it("cuenta los rastros activos sobre el total (sin las habilidades)", () => {
    const tree = buildTraceTree(SEELE, [{ pointId: 1102001, level: 6 }, { pointId: 1102101, level: 1 }, { pointId: 1102202, level: 1 }], 6);
    expect(tree.counts).toEqual({ active: 2, total: 13 });
  });

  it("los ids guardados que no están en el catálogo no inventan nodos", () => {
    const tree = buildTraceTree(SEELE, [{ pointId: 5555555, level: 1 }], 6);
    expect(tree.nodes).toHaveLength(18);
    expect(tree.counts.active).toBe(0);
  });

  it("sin nodos devuelve un árbol vacío", () => {
    expect(buildTraceTree([], [], 6)).toMatchObject({ nodes: [], edges: [], rows: 0, cols: 0, counts: { active: 0, total: 0 } });
  });
});

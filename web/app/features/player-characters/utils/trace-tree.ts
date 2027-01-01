import type { CatalogTrace } from "../interfaces/player-character.interface";

export type TraceKind = "skill" | "major" | "minor";
export type TraceState = "active" | "off" | "locked";

export interface TraceNodeView {
  id: number;
  kind: TraceKind;
  col: number;
  row: number;
  /** Nivel guardado de una habilidad; null si no hay dato. Los rastros no tienen nivel. */
  level: number | null;
  maxLevel: number;
  state: TraceState;
  trace: CatalogTrace;
}

export interface TraceTree {
  nodes: TraceNodeView[];
  edges: { from: number; to: number }[];
  cols: number;
  rows: number;
  /** Rastros (sin las habilidades) activos sobre el total. */
  counts: { active: number; total: number };
}

/** Columnas del árbol: cuatro habilidades, la técnica al final. */
const COLS = 5;
const TECHNIQUE_COL = COLS - 1;

function kindOf(anchor: number): TraceKind | null {
  if (anchor >= 1 && anchor <= 5) return "skill";
  if (anchor >= 6 && anchor <= 8) return "major";
  if (anchor >= 9 && anchor <= 18) return "minor";
  return null;
}

/**
 * Árbol de habilidades y rastros como el juego: las habilidades arriba, los tres rastros mayores y la
 * cadena de la técnica en la segunda fila, y cada rastro menor debajo del que lo exige. Los anchors
 * fuera de Point01..Point18 (habilidades extra) no entran. Lo guardado decide el estado; el catálogo,
 * la forma. Un id guardado que no está en el catálogo no inventa un nodo.
 */
export function buildTraceTree(
  catalog: readonly CatalogTrace[],
  saved: readonly { pointId: number; level: number }[],
  promotion: number,
  /** El editor decide con el nivel y la ascensión; sin esto, solo cuenta la ascensión del primer nivel. */
  isLocked: (trace: CatalogTrace) => boolean = (trace) => promotion < trace.requiredPromotion,
): TraceTree {
  const levelOf = new Map(saved.map((s) => [s.pointId, s.level]));
  const nodes = catalog
    .flatMap((trace) => {
      const kind = kindOf(trace.anchor);
      return kind ? [{ trace, kind }] : [];
    })
    .sort((a, b) => a.trace.anchor - b.trace.anchor);
  const ids = new Set(nodes.map((n) => n.trace.id));

  const taken = new Set<string>();
  const place = new Map<number, [number, number]>();
  const put = (id: number, col: number, row: number) => {
    taken.add(`${col},${row}`);
    place.set(id, [col, row]);
  };
  const freeCol = (from: number, row: number): number => {
    for (let col = from; col < COLS; col += 1) if (!taken.has(`${col},${row}`)) return col;
    for (let col = from - 1; col >= 0; col -= 1) if (!taken.has(`${col},${row}`)) return col;
    return COLS; // sin lugar: se agrega una columna más antes que pisar otro nodo
  };

  for (const { trace, kind } of nodes) {
    if (kind === "skill") put(trace.id, trace.anchor === 5 ? TECHNIQUE_COL : trace.anchor - 1, 0);
    if (kind === "major") put(trace.id, trace.anchor - 6, 1);
  }

  // Los menores en orden de anchor; si el requisito todavía no tiene lugar, se reintenta.
  let pending = nodes.filter((n) => n.kind === "minor");
  while (pending.length > 0) {
    const next = pending.filter((n) => {
      const parent = n.trace.preIds.find((id) => ids.has(id));
      return parent !== undefined && !place.has(parent);
    });
    const ready = pending.filter((n) => !next.includes(n));
    for (const { trace } of ready) {
      const parent = trace.preIds.find((id) => ids.has(id));
      if (parent === undefined) {
        // Sin requisito conocido: la cadena de la técnica (Point09) o una fila propia.
        put(trace.id, freeCol(TECHNIQUE_COL, 1), 1);
        continue;
      }
      const [pCol, pRow] = place.get(parent)!;
      put(trace.id, freeCol(pCol, pRow + 1) , pRow + 1);
    }
    if (ready.length === 0) {
      // Ciclo o requisito sin resolver: se colocan como raíces para no quedar en un bucle.
      for (const { trace } of next) put(trace.id, freeCol(TECHNIQUE_COL, 1), 1);
      break;
    }
    pending = next;
  }

  const views: TraceNodeView[] = nodes.map(({ trace, kind }) => {
    const [col, row] = place.get(trace.id) ?? [0, 0];
    const saved = levelOf.get(trace.id);
    const active = saved !== undefined && saved > 0;
    return {
      id: trace.id,
      kind,
      col,
      row,
      level: kind === "skill" ? (saved ?? null) : null,
      maxLevel: trace.maxLevel,
      state: active ? "active" : isLocked(trace) ? "locked" : "off",
      trace,
    };
  });

  const edges = nodes.flatMap(({ trace }) =>
    trace.preIds.filter((id) => ids.has(id) && place.has(id)).map((from) => ({ from, to: trace.id })),
  );
  const traces = views.filter((n) => n.kind !== "skill");

  return {
    nodes: views,
    edges,
    cols: views.length === 0 ? 0 : Math.max(...views.map((n) => n.col)) + 1,
    rows: views.length === 0 ? 0 : Math.max(...views.map((n) => n.row)) + 1,
    counts: { active: traces.filter((n) => n.state === "active").length, total: traces.length },
  };
}

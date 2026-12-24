import { resolveNickname } from "../../../core/utils/game-text";
import type {
  CharacterTraces,
  MajorTrace,
  SkillTreeApi,
  TraceBonus,
} from "../interfaces/character.interface";
import { formatNumber, mainStatShortLabel, percentText } from "./character.builds";
import { splitByVersion } from "./character.versions";

const MAJOR_ANCHORS = { from: 6, to: 8 };
const MINOR_ANCHORS = { from: 9, to: 18 };

/** Las propiedades terminadas en "Delta" son valores planos (VEL); el resto, fracciones. */
const FLAT_SUFFIX = "Delta";

/** Quita el error de coma flotante de las sumas (0.04 + 0.06 + …). */
const round = (value: number) => Math.round(value * 1e6) / 1e6;

interface TraceNode {
  anchor: number;
  tree: SkillTreeApi;
}

const inRange = (n: number, range: { from: number; to: number }) => n >= range.from && n <= range.to;

function toMajorTrace({ tree }: TraceNode): MajorTrace | null {
  const name = tree.name?.trim();
  const desc = tree.desc?.trim();
  if (!name || !desc) return null;
  const promotion = tree.levels?.[0]?.promotion ?? 0;
  return {
    id: tree.id,
    name: resolveNickname(name),
    desc: resolveNickname(desc),
    params: tree.params?.[0] ?? [],
    icon: tree.icon ?? "",
    requiredAscension: promotion > 0 ? promotion : null,
  };
}

/** Suma los rastros menores por propiedad, en el orden en que aparece cada una. */
function sumMinorTraces(nodes: TraceNode[]): { bonuses: TraceBonus[]; minorCount: number } {
  const byType = new Map<string, TraceBonus>();
  let minorCount = 0;

  for (const { tree } of nodes) {
    let counted = false;
    for (const { type, value } of tree.levels?.[0]?.properties ?? []) {
      if (!Number.isFinite(value)) continue;
      // Sin etiqueta conocida ni nombre no se muestra nada: nunca el identificador crudo.
      const label = mainStatShortLabel(type, resolveNickname(tree.name?.trim() ?? ""));
      if (!label) continue;
      const bonus = byType.get(type);
      if (bonus) bonus.total = round(bonus.total + value);
      else {
        byType.set(type, {
          type,
          label,
          icon: tree.icon ?? "",
          total: round(value),
          isPercent: !type.endsWith(FLAT_SUFFIX),
        });
      }
      counted = true;
    }
    if (counted) minorCount += 1;
  }

  return { bonuses: [...byType.values()], minorCount };
}

function toTraceSet(trees: SkillTreeApi[]): CharacterTraces | null {
  // Un anchor repetido cuenta una sola vez.
  const byAnchor = new Map<number, SkillTreeApi>();
  for (const tree of trees) {
    const anchor = Number(tree.anchor.slice("Point".length));
    if (!byAnchor.has(anchor)) byAnchor.set(anchor, tree);
  }
  const nodes: TraceNode[] = [...byAnchor]
    .map(([anchor, tree]) => ({ anchor, tree }))
    .sort((a, b) => a.anchor - b.anchor);

  const major = nodes
    .filter((n) => inRange(n.anchor, MAJOR_ANCHORS))
    .map(toMajorTrace)
    .filter((t): t is MajorTrace => t !== null);
  const { bonuses, minorCount } = sumMinorTraces(
    nodes.filter((n) => inRange(n.anchor, MINOR_ANCHORS)),
  );

  return major.length === 0 && bonuses.length === 0 ? null : { major, bonuses, minorCount };
}

/** true si el anchor es de un rastro (Point06..Point18); el resto del árbol se ignora. */
function isTraceAnchor(anchor: string): boolean {
  const match = /^Point(\d+)$/.exec(anchor);
  if (!match) return false;
  const number = Number(match[1]);
  return inRange(number, MAJOR_ANCHORS) || inRange(number, MINOR_ANCHORS);
}

/** Separa los rastros en el set normal y el mejorado (ver `splitByVersion`). */
export function toCharacterTraces(
  characterId: number,
  trees: SkillTreeApi[],
): { normal: CharacterTraces | null; enhanced: CharacterTraces | null } {
  const { normal, enhanced, unknown } = splitByVersion(
    characterId,
    trees.filter((tree) => isTraceAnchor(tree.anchor)),
    3,
  );
  for (const tree of unknown) {
    console.warn(`Rastro omitido (${tree.id}): prefijo desconocido para el personaje ${characterId}`);
  }

  return { normal: toTraceSet(normal), enhanced: toTraceSet(enhanced) };
}

/** Total de un bonus para mostrar: "+28 %" (con espacio duro) o "+9". */
export function formatTraceTotal(bonus: TraceBonus): string {
  return bonus.isPercent ? `+${percentText(bonus.total * 100)}` : `+${formatNumber(bonus.total)}`;
}

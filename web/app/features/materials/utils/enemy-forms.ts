import { ELEMENT_ORDER, type ElementId } from "../../../core/utils/game.meta";
import type {
  EnemyFormSet,
  EnemyRank,
  EnemyResistance,
  MaterialEnemy,
  MaterialEnemyForm,
} from "../interfaces/material.interface";
import { ENEMY_RANK_ORDER } from "./material.utils";

/**
 * Sufijos que Dimbreath agrega a un mismo enemigo según la forma o el modo en que aparece.
 * Para ocultar otra forma basta con sumarla acá (en minúsculas o no; se compara sin tildes).
 * "(contaminado)" y "(mecánico)" son formas del mismo enemigo (mismo modelo e icono). En cambio,
 * los demás sufijos con dos puntos ("Skott: Unidad de Producción en Masa", "Escuadrón de
 * Vengadores: Perro") son enemigos distintos: no van.
 */
export const ENEMY_FORM_SUFFIXES = {
  /** Se quitan como "Nombre (error)". */
  parenthesis: ["error", "intacto", "proyección", "cerrada", "ilusión", "simulación", "contaminado", "mecánico"],
  /** Se quitan como "Nombre: Final". */
  colon: ["Inicio", "Final"],
} as const;

/** Un carácter sin tilde y en minúscula, conservando la longitud para que los índices coincidan. */
function foldChar(char: string): string {
  const folded = char.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return folded.length === char.length ? folded : char;
}

/** Minúsculas y sin tildes; la longitud es la misma que la del texto original en NFC. */
const fold = (text: string) => Array.from(text, foldChar).join("");

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const alternatives = (values: readonly string[]) => values.map((v) => escapeRegExp(fold(v))).join("|");

const SUFFIX_PATTERNS = [
  new RegExp(`\\s*\\(\\s*(?:${alternatives(ENEMY_FORM_SUFFIXES.parenthesis)})\\s*\\)\\s*$`),
  new RegExp(`\\s*:\\s*(?:${alternatives(ENEMY_FORM_SUFFIXES.colon)})\\s*$`),
];

/**
 * Nombre del enemigo sin los sufijos de forma ("(error)", ": Final"…), quitados al final y en
 * cualquier combinación. Ignora mayúsculas y tildes. Si quedara vacío, devuelve el nombre recortado.
 */
export function enemyBaseName(name: string): string {
  let current = name.normalize("NFC");
  for (let changed = true; changed; ) {
    changed = false;
    const folded = fold(current);
    for (const pattern of SUFFIX_PATTERNS) {
      const match = pattern.exec(folded);
      if (match) {
        current = current.slice(0, match.index);
        changed = true;
        break;
      }
    }
  }
  return current.trim() || name.trim();
}

const groupKey = (name: string) => fold(enemyBaseName(name)).replace(/\s+/g, " ").trim();

/**
 * true si ambas tarjetas son el mismo enemigo: comparten algún id o el mismo nombre base. Sirve para
 * cruzar listas donde una trae la forma normal y la otra "(error)" o "(intacto)".
 */
export function sameEnemy(a: MaterialEnemy, b: MaterialEnemy): boolean {
  return a.ids.some((id) => b.ids.includes(id)) || groupKey(a.name) === groupKey(b.name);
}

const byId = (a: MaterialEnemyForm, b: MaterialEnemyForm) => a.id - b.id;

const byElementOrder = (a: ElementId, b: ElementId) =>
  ELEMENT_ORDER.indexOf(a) - ELEMENT_ORDER.indexOf(b);

const weaknessKey = (weaknesses: ElementId[]) => [...weaknesses].sort(byElementOrder).join(",");

const resistanceKey = (resistances: EnemyResistance[]) =>
  [...resistances]
    .sort((a, b) => byElementOrder(a.element, b.element))
    .map((r) => `${r.element}:${r.value}`)
    .join(",");

const unique = <T>(values: T[]): T[] => [...new Set(values)];

/** Reparte las formas de un nombre base en variantes: una por cada icono distinto. */
function splitByIcon(members: MaterialEnemyForm[]): MaterialEnemyForm[][] {
  const byIcon = new Map<string, MaterialEnemyForm[]>();
  const withoutIcon: MaterialEnemyForm[] = [];
  for (const member of members) {
    if (member.icon === null) withoutIcon.push(member);
    else byIcon.set(member.icon, [...(byIcon.get(member.icon) ?? []), member]);
  }
  if (byIcon.size === 0) return [members];

  // `members` ya viene por id, así que el primer icono insertado es el del menor id.
  const variants = [...byIcon.values()];
  variants[0] = [...variants[0], ...withoutIcon].sort(byId);
  return variants;
}

/** Arma la tarjeta de pantalla de un conjunto de formas (ya ordenadas por id). */
function toCard(forms: MaterialEnemyForm[]): MaterialEnemy {
  const [first] = forms;

  const withWeaknesses = forms.filter((f) => f.weaknesses.length > 0);
  const weaknessKeys = unique(withWeaknesses.map((f) => weaknessKey(f.weaknesses)));
  const weaknessesVary = weaknessKeys.length > 1;
  let weaknesses: ElementId[] = [];
  if (withWeaknesses.length > 0) {
    weaknesses = withWeaknesses[0].weaknesses.filter((element) =>
      withWeaknesses.every((f) => f.weaknesses.includes(element)),
    );
  }

  const withResistances = forms.filter((f) => f.resistances.length > 0);
  const resistancesVary = unique(withResistances.map((f) => resistanceKey(f.resistances))).length > 1;
  const resistances = !resistancesVary && withResistances.length > 0 ? withResistances[0].resistances : [];

  const formSets: EnemyFormSet[] = [];
  if (weaknessesVary || resistancesVary) {
    const sets = new Map<string, MaterialEnemyForm[]>();
    for (const form of forms) {
      const hasVaryingData =
        (weaknessesVary && form.weaknesses.length > 0) ||
        (resistancesVary && form.resistances.length > 0);
      if (!hasVaryingData) continue;
      const signature = JSON.stringify([
        weaknessesVary ? weaknessKey(form.weaknesses) : null,
        resistancesVary ? resistanceKey(form.resistances) : null,
      ]);
      sets.set(signature, [...(sets.get(signature) ?? []), form]);
    }
    for (const members of sets.values()) {
      formSets.push({
        forms: unique(members.map((m) => m.name)),
        weaknesses: weaknessesVary ? members[0].weaknesses : weaknesses,
        resistances: resistancesVary ? members[0].resistances : resistances,
      });
    }
  }

  const rank = forms.reduce<EnemyRank>(
    (best, f) =>
      ENEMY_RANK_ORDER.indexOf(f.rank) < ENEMY_RANK_ORDER.indexOf(best) ? f.rank : best,
    first.rank,
  );

  return {
    id: first.id,
    ids: forms.map((f) => f.id),
    name: enemyBaseName(first.name),
    forms: unique(forms.map((f) => f.name)),
    icon: forms.find((f) => f.icon !== null)?.icon ?? null,
    rank,
    weaknesses,
    weaknessesVary,
    resistances,
    resistancesVary,
    formSets,
    description: forms.find((f) => f.description.length > 0)?.description ?? [],
    worlds: [],
  };
}

/**
 * Dimbreath trae un mismo enemigo en varias formas (error, intacto, inicio/final…) con ids
 * distintos. Las une por nombre base: cada icono distinto es una variante (tarjeta aparte) y las
 * formas sin icono se suman a la variante de menor id. Solo afecta la presentación.
 */
export function groupEnemyForms(forms: MaterialEnemyForm[]): MaterialEnemy[] {
  const groups = new Map<string, MaterialEnemyForm[]>();
  for (const form of [...forms].sort(byId)) {
    const key = groupKey(form.name);
    groups.set(key, [...(groups.get(key) ?? []), form]);
  }
  return [...groups.values()].flatMap((members) => splitByIcon(members).map(toCard));
}

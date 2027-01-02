import { RELIC_SLOT_LABEL, type RelicSlot } from "../../../core/utils/game.meta";
import type {
  DraftRelic,
  DraftSub,
  RecommendedRelics,
  RelicAffix,
  RelicCatalog,
  RelicPiece,
  RelicSetInfo,
  RelicSubAffix,
  RelicTrim,
} from "../interfaces/character-editor.interface";
import type { PlayerRelic, PlayerStat } from "../interfaces/player-character.interface";
import type { BuildProblem } from "./build-rules";
import { formatStatValue, statLabel } from "./stat-format";

/**
 * Reglas de las reliquias (T10b): espejo de `validarReliquia` en backend/src/playerCharacters/validar-build.ts
 * para que el editor no ofrezca nada imposible, y las operaciones del panel (set, rareza, substats). El
 * servidor sigue decidiendo; los casos de backend/test/fixtures/build-rules.cases.json (`reliquias`) corren
 * en los dos lados.
 */

export const RELIC_SLOTS: readonly RelicSlot[] = ["HEAD", "HAND", "BODY", "FOOT", "NECK", "OBJECT"];
/** Una pieza muestra hasta 4 substats. */
export const MAX_SUBSTATS = 4;
/** La aparición inicial más 5 mejoras: "Mejoras" va de 0 a 5 (L24). */
export const MAX_UPGRADES = 5;
const MAX_COUNT = MAX_UPGRADES + 1;

export const isPlanarSlot = (slot: RelicSlot): boolean => slot === "NECK" || slot === "OBJECT";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

/** El catálogo guarda `CriticalChanceBase` en el principal y `CriticalChance` en el substat. */
export const stripBase = (property: string): string => (property.endsWith("Base") && property.length > 4 ? property.slice(0, -4) : property);

interface RelicIndex {
  pieces: Map<number, RelicPiece>;
  sets: Map<number, RelicSetInfo>;
  mains: Map<number, RelicAffix[]>;
  subs: Map<number, RelicSubAffix[]>;
}

const INDEX = new WeakMap<RelicCatalog, RelicIndex>();

function groupBy<T extends { group: number; affixId: number }>(items: readonly T[]): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const item of items) out.set(item.group, [...(out.get(item.group) ?? []), item]);
  for (const list of out.values()) list.sort((a, b) => a.affixId - b.affixId);
  return out;
}

function indexOf(catalog: RelicCatalog): RelicIndex {
  let index = INDEX.get(catalog);
  if (!index) {
    index = {
      pieces: new Map(catalog.pieces.map((p) => [p.id, p])),
      sets: new Map(catalog.sets.map((s) => [s.id, s])),
      mains: groupBy(catalog.mains),
      subs: groupBy(catalog.subs),
    };
    INDEX.set(catalog, index);
  }
  return index;
}

export const pieceOf = (catalog: RelicCatalog, id: number): RelicPiece | undefined => indexOf(catalog).pieces.get(id);
export const setOf = (catalog: RelicCatalog, id: number): RelicSetInfo | undefined => indexOf(catalog).sets.get(id);

/** Los stats principales posibles de esa pieza (hay piezas de 4 estrellas con grupo propio). */
export const mainOptions = (catalog: RelicCatalog, piece: RelicPiece): RelicAffix[] =>
  piece.mainGroup === null ? [] : (indexOf(catalog).mains.get(piece.mainGroup) ?? []);

export const subOptions = (catalog: RelicCatalog, piece: RelicPiece): RelicSubAffix[] =>
  piece.subGroup === null ? [] : (indexOf(catalog).subs.get(piece.subGroup) ?? []);

/** Nombre corto de un afijo; "PV %" para distinguirlo de los PV planos. */
export function affixLabel(affix: Pick<RelicAffix, "property" | "name" | "isPercent">): string {
  const label = statLabel({ property: affix.property, name: affix.name }) ?? affix.name;
  return affix.isPercent && /^(PV|ATQ|DEF)$/.test(label) ? `${label}\u00a0%` : label;
}

/** Las piezas de un set en una ranura. */
const piecesFor = (catalog: RelicCatalog, setId: number, slot: RelicSlot): RelicPiece[] =>
  catalog.pieces.filter((p) => p.setId === setId && p.slot === slot);

/** Las rarezas que el set tiene en esa ranura, de mayor a menor. */
export const rarityChoices = (catalog: RelicCatalog, setId: number, slot: RelicSlot): number[] =>
  [...new Set(piecesFor(catalog, setId, slot).map((p) => p.rarity))].sort((a, b) => b - a);

/** La pieza de ese set, ranura y rareza. Si hay dos, la de más stats principales posibles (y la de menor id). */
export function bestPiece(catalog: RelicCatalog, setId: number, slot: RelicSlot, rarity: number): RelicPiece | null {
  const found = piecesFor(catalog, setId, slot).filter((p) => p.rarity === rarity);
  found.sort((a, b) => mainOptions(catalog, b).length - mainOptions(catalog, a).length || a.id - b.id);
  return found[0] ?? null;
}

/** Los sets que van en esa ranura: de caverna en las cuatro primeras, planares en esfera y cuerda. */
export const setsForSlot = (catalog: RelicCatalog, slot: RelicSlot): RelicSetInfo[] =>
  catalog.sets
    .filter((s) => s.isPlanar === isPlanarSlot(slot) && catalog.pieces.some((p) => p.setId === s.id && p.slot === slot))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

/* ---------- Valores ---------- */

export const mainValue = (affix: Pick<RelicAffix, "base" | "step">, level: number): number => affix.base + affix.step * level;
export const subValue = (affix: Pick<RelicAffix, "base" | "step">, count: number, steps: number): number => affix.base * count + affix.step * steps;

export interface SubValue {
  count: number;
  steps: number;
  value: number;
}

/** Todos los valores posibles de un substat, de 1 a 6 apariciones, de menor a mayor y sin repetir (R39). */
export function subValues(affix: RelicSubAffix): SubValue[] {
  const seen = new Map<number, SubValue>();
  for (let count = 1; count <= MAX_COUNT; count += 1) {
    for (let steps = 0; steps <= affix.stepsPerUpgrade * count; steps += 1) {
      const value = subValue(affix, count, steps);
      const key = Math.round(value * 1e6);
      if (!seen.has(key)) seen.set(key, { count, steps, value });
    }
  }
  return [...seen.values()].sort((a, b) => a.value - b.value);
}

/** Lo que se ve de un valor: la misma definición de "distinto" que usa todo el editor (`formatStatValue`). */
const shownSub = (affix: RelicSubAffix, count: number, steps: number): string | null =>
  formatStatValue({ property: affix.property, value: subValue(affix, count, steps), isPercent: affix.isPercent });

/**
 * Los valores a los que puede moverse el substat: sin más mejoras que el margen, o que las que ya tiene si se
 * pasa. Lo usa Re Pág / Av Pág; - y + recorren cantidad por cantidad (`stepSub`).
 */
function reachableValues(sub: DraftSub, affix: RelicSubAffix, maxUpgrades: number): SubValue[] {
  const maxCount = Math.max(maxUpgrades + 1, sub.count);
  return subValues(affix).filter((v) => v.count <= maxCount);
}

/**
 * El paso siguiente (+1) o anterior (-1), sin mezclar cantidades (L53): recorre los pasos de la cantidad de
 * mejoras actual y recién cuando se acaban (o ya no cambia lo que se ve) pasa a la cantidad siguiente o anterior,
 * al primer valor que se MUESTRA distinto en esa dirección. Nunca + baja la cantidad ni - la sube, ni un toque
 * aplicado deja el mismo número a la vista. `maxUpgrades` es el margen del substat (`subRoom`): no pasa a una
 * cantidad con más mejoras que eso (L50); bajar siempre se puede. En los bordes queda igual.
 */
export function stepSub(sub: DraftSub, affix: RelicSubAffix, delta: 1 | -1, maxUpgrades: number = MAX_UPGRADES): DraftSub {
  const current = subValue(affix, sub.count, sub.steps);
  const shown = shownSub(affix, sub.count, sub.steps);
  const maxCount = Math.max(maxUpgrades + 1, sub.count);
  const ahead = (count: number, steps: number) => {
    const value = subValue(affix, count, steps);
    return (value - current) * delta > 1e-9 && shownSub(affix, count, steps) !== shown;
  };
  // Primero, los pasos de la misma cantidad.
  for (let steps = sub.steps + delta; steps >= 0 && steps <= affix.stepsPerUpgrade * sub.count; steps += delta) {
    if (ahead(sub.count, steps)) return { ...sub, steps };
  }
  // Después, la cantidad siguiente (o anterior): el primer valor que se ve distinto hacia ese lado.
  for (let count = sub.count + delta; count >= 1 && count <= maxCount; count += delta) {
    const last = affix.stepsPerUpgrade * count;
    for (let i = 0; i <= last; i += 1) {
      const steps = delta > 0 ? i : last - i;
      if (ahead(count, steps)) return { ...sub, count, steps };
    }
  }
  return sub;
}

const PATH = new WeakMap<RelicSubAffix, DraftSub[]>();

/** El recorrido completo con +: de 1 aparición sin pasos hasta el máximo, en el mismo orden que `stepSub`. */
function subPath(affix: RelicSubAffix): DraftSub[] {
  let path = PATH.get(affix);
  if (!path) {
    let sub: DraftSub = { affixId: affix.affixId, count: 1, steps: 0 };
    path = [sub];
    for (let i = 0; i < 1000; i += 1) {
      const next = stepSub(sub, affix, 1, MAX_UPGRADES);
      if (next === sub) break;
      path.push(next);
      sub = next;
    }
    PATH.set(affix, path);
  }
  return path;
}

/**
 * Dónde está el substat en el recorrido de - y + (para `aria-valuenow` y `aria-valuemax`): sube con cada + y baja
 * con cada -, en el mismo orden que los botones. Un valor fuera del recorrido queda en el último anterior.
 */
export function subPosition(affix: RelicSubAffix, sub: Pick<DraftSub, "count" | "steps">): { index: number; max: number } {
  const path = subPath(affix);
  let index = 0;
  for (let i = 0; i < path.length; i += 1) {
    if (path[i].count < sub.count || (path[i].count === sub.count && path[i].steps <= sub.steps)) index = i;
  }
  return { index, max: path.length - 1 };
}

/**
 * Re Pág (+1) / Av Pág (-1): salta una mejora entera, al primer valor mayor con una aparición más o al mayor de
 * los menores con una menos. Con el mismo tope que `stepSub`; en los extremos queda igual.
 */
export function jumpSub(sub: DraftSub, affix: RelicSubAffix, delta: 1 | -1, maxUpgrades: number = MAX_UPGRADES): DraftSub {
  const current = subValue(affix, sub.count, sub.steps);
  const values = reachableValues(sub, affix, maxUpgrades);
  const next =
    delta > 0
      ? values.find((v) => v.count > sub.count && v.value > current + 1e-9)
      : values.reverse().find((v) => v.count < sub.count && v.value < current - 1e-9);
  return next ? { ...sub, count: next.count, steps: next.steps } : sub;
}

/**
 * "Mejoras" de 0 a 5: la cantidad es `mejoras + 1`, y los pasos conservan la proporción que tenían. Con
 * `maxUpgrades` no pasa de ese margen (nunca por debajo de lo que el substat ya tiene: bajar siempre se puede).
 */
export function withUpgrades(sub: DraftSub, affix: RelicSubAffix, upgrades: number, maxUpgrades: number = MAX_UPGRADES): DraftSub {
  const allowed = Math.max(maxUpgrades, sub.count - 1);
  const count = clamp(Math.round(upgrades), 0, Math.min(MAX_UPGRADES, allowed)) + 1;
  const before = affix.stepsPerUpgrade * Math.max(1, sub.count);
  const ratio = before > 0 ? clamp(sub.steps / before, 0, 1) : 0;
  return { ...sub, count, steps: Math.round(ratio * affix.stepsPerUpgrade * count) };
}

/* ---------- Mejoras de una pieza (L24, L26) ---------- */

export interface UpgradeBudget {
  /** Substats que puede tener a ese nivel. */
  maxSubs: number;
  /** Mejoras posibles si empezó con el máximo de substats (el tope del servidor). */
  cap: number;
  /** Mejoras posibles si empezó con un substat menos, cuando es distinto. */
  capIfFewer: number | null;
  /** Mejoras cargadas: la suma de `cantidad - 1`. */
  used: number;
}

const budgetAt = (appearances: number) => Math.max(0, appearances - Math.min(MAX_SUBSTATS, appearances));

/** Apariciones: las iniciales (rareza - 1) más una cada 3 niveles. Hasta 4 substats; el resto son mejoras. */
export function upgradeBudget(rarity: number, level: number, subs: readonly DraftSub[]): UpgradeBudget {
  const total = rarity - 1 + Math.floor(level / 3);
  const cap = budgetAt(total);
  const fewer = budgetAt(rarity - 2 + Math.floor(level / 3));
  return {
    maxSubs: Math.max(0, Math.min(MAX_SUBSTATS, total)),
    cap,
    capIfFewer: fewer < cap ? fewer : null,
    used: subs.reduce((sum, s) => sum + Math.max(0, s.count - 1), 0),
  };
}

/**
 * Las mejoras que puede tener un substat sin pasar el tope de la pieza: lo que le queda a la pieza más lo que el
 * substat ya tiene. Una pieza ya pasada del tope (guardada o recortada) no sube, pero tampoco queda por debajo de
 * lo que tiene, para poder bajarla (L50).
 */
export function subRoom(rarity: number, level: number, subs: readonly DraftSub[], index: number): number {
  const { cap, used } = upgradeBudget(rarity, level, subs);
  const own = Math.max(0, (subs[index]?.count ?? 1) - 1);
  return clamp(Math.max(own, cap - (used - own)), 0, MAX_UPGRADES);
}

/* ---------- Piezas nuevas, set, rareza y copia ---------- */

/** El principal por propiedad en las opciones de la pieza; si no, el recomendado; si no, el único o el primero. */
function pickMain(options: readonly RelicAffix[], property: string | null, recommended: readonly string[]): RelicAffix | undefined {
  return (
    (property ? options.find((o) => o.property === property) : undefined) ??
    recommended.map((p) => options.find((o) => o.property === p)).find(Boolean) ??
    options[0]
  );
}

/** Los substats pasados a los afijos de otra pieza por su propiedad, con los pasos dentro de lo posible. */
function mapSubs(catalog: RelicCatalog, from: RelicPiece | undefined, to: RelicPiece, subs: readonly DraftSub[]): DraftSub[] {
  const before = from ? subOptions(catalog, from) : [];
  const after = subOptions(catalog, to);
  return subs.flatMap((sub) => {
    const property = before.find((a) => a.affixId === sub.affixId)?.property;
    const affix = property ? after.find((a) => a.property === property) : after.find((a) => a.affixId === sub.affixId);
    if (!affix) return [];
    return [{ affixId: affix.affixId, count: sub.count, steps: Math.min(sub.steps, affix.stepsPerUpgrade * sub.count) }];
  });
}

/** Una pieza nueva de ese set: rareza 5 (o la mayor que tenga), nivel al tope, el principal recomendado y sin substats. */
export function newRelic(catalog: RelicCatalog, slot: RelicSlot, setId: number, recommended: RecommendedRelics | undefined): DraftRelic | null {
  const rarity = rarityChoices(catalog, setId, slot)[0];
  const piece = rarity === undefined ? null : bestPiece(catalog, setId, slot, rarity);
  if (!piece) return null;
  const main = pickMain(mainOptions(catalog, piece), null, recommended?.mainStats[slot] ?? []);
  return main ? { slot, id: piece.id, level: piece.maxLevel, main: main.affixId, subs: [] } : null;
}

/** Otro set: la misma rareza si la tiene (si no, la mayor); conserva nivel, principal y substats que existan. */
export function changeRelicSet(catalog: RelicCatalog, relic: DraftRelic, setId: number, recommended: RecommendedRelics | undefined): DraftRelic {
  const current = pieceOf(catalog, relic.id);
  if (current?.setId === setId) return relic;
  const choices = rarityChoices(catalog, setId, relic.slot);
  const rarity = current && choices.includes(current.rarity) ? current.rarity : choices[0];
  const piece = rarity === undefined ? null : bestPiece(catalog, setId, relic.slot, rarity);
  if (!piece) return relic;
  const property = current ? (mainOptions(catalog, current).find((m) => m.affixId === relic.main)?.property ?? null) : null;
  const main = pickMain(mainOptions(catalog, piece), property, recommended?.mainStats[relic.slot] ?? []);
  if (!main) return relic;
  return fitBudget(piece, {
    slot: relic.slot,
    id: piece.id,
    level: Math.min(relic.level, piece.maxLevel),
    main: main.affixId,
    subs: mapSubs(catalog, current, piece, relic.subs),
  }).relic;
}

/** Recorta substats y mejoras de más para esa pieza y nivel: primero los últimos. */
function fitBudget(piece: RelicPiece, relic: DraftRelic): { relic: DraftRelic; subs: number; upgrades: number } {
  const budget = upgradeBudget(piece.rarity, relic.level, []);
  const subs = relic.subs.slice(0, budget.maxSubs).map((s) => ({ ...s }));
  let extra = upgradeBudget(piece.rarity, relic.level, subs).used - budget.cap;
  let upgrades = 0;
  for (let i = subs.length - 1; i >= 0 && extra > 0; i -= 1) {
    const cut = Math.min(extra, subs[i].count - 1);
    if (cut <= 0) continue;
    const ratio = subs[i].steps / Math.max(1, subs[i].count);
    subs[i].count -= cut;
    subs[i].steps = Math.min(subs[i].steps, Math.round(ratio * subs[i].count));
    extra -= cut;
    upgrades += cut;
  }
  return { relic: { ...relic, subs }, subs: relic.subs.length - subs.length, upgrades };
}

/**
 * Otra rareza del mismo set (Diseño T10): conserva los substats y ajusta nivel y mejoras a lo que admite.
 * `trim` dice qué se recortó (null si nada), para avisarlo.
 */
export function changeRelicRarity(catalog: RelicCatalog, relic: DraftRelic, rarity: number): { relic: DraftRelic; trim: RelicTrim | null } {
  const current = pieceOf(catalog, relic.id);
  const piece = current ? bestPiece(catalog, current.setId, relic.slot, rarity) : null;
  if (!current || !piece || piece.rarity === current.rarity) return { relic, trim: null };
  const property = mainOptions(catalog, current).find((m) => m.affixId === relic.main)?.property ?? null;
  const options = mainOptions(catalog, piece);
  const main = pickMain(options, property, []);
  if (!main) return { relic, trim: null };
  const level = Math.min(relic.level, piece.maxLevel);
  const mapped = mapSubs(catalog, current, piece, relic.subs).map((sub) => {
    const affix = subOptions(catalog, piece).find((a) => a.affixId === sub.affixId)!;
    return { ...sub, steps: Math.min(sub.steps, affix.stepsPerUpgrade * sub.count) };
  });
  const fitted = fitBudget(piece, { slot: relic.slot, id: piece.id, level, main: main.affixId, subs: mapped });
  // Pasos de más por la cantidad nueva: de nuevo dentro de lo posible.
  const subs = fitted.relic.subs.map((sub) => {
    const affix = subOptions(catalog, piece).find((a) => a.affixId === sub.affixId)!;
    return { ...sub, steps: Math.min(sub.steps, affix.stepsPerUpgrade * sub.count) };
  });
  const trim: RelicTrim = {
    rarity: piece.rarity,
    level: level < relic.level ? { from: relic.level, to: level } : null,
    subs: fitted.subs + (relic.subs.length - mapped.length),
    upgrades: fitted.upgrades,
    main: property !== main.property,
  };
  const trimmed = trim.level !== null || trim.subs > 0 || trim.upgrades > 0 || trim.main;
  return { relic: { ...fitted.relic, subs }, trim: trimmed ? trim : null };
}

/** La pieza de la misma ranura de otro personaje, como copia independiente (R41); null si no se puede usar acá. */
export function copyRelic(catalog: RelicCatalog, slot: RelicSlot, source: DraftRelic): DraftRelic | null {
  const piece = pieceOf(catalog, source.id);
  if (!piece || piece.slot !== slot || source.slot !== slot) return null;
  return { slot, id: source.id, level: source.level, main: source.main, subs: source.subs.map((s) => ({ ...s })) };
}

/* ---------- Build recomendada (R37) ---------- */

/**
 * La pieza recomendada de una ranura: el set por id, rareza 5, nivel al tope, el stat principal buscado por
 * propiedad en el grupo de la pieza y sin substats. Sin principal recomendado que exista en la pieza (y con
 * más de una opción), la ranura queda vacía: no se inventa.
 */
export function recommendedRelic(catalog: RelicCatalog, slot: RelicSlot, recommended: RecommendedRelics | undefined): DraftRelic | null {
  const set = isPlanarSlot(slot) ? recommended?.planar : recommended?.cavern;
  if (!set) return null;
  const piece = bestPiece(catalog, set.setId, slot, 5);
  if (!piece) return null;
  const options = mainOptions(catalog, piece);
  const wanted = recommended?.mainStats[slot] ?? [];
  const main = wanted.map((p) => options.find((o) => o.property === p)).find(Boolean) ?? (options.length === 1 ? options[0] : undefined);
  return main ? { slot, id: piece.id, level: piece.maxLevel, main: main.affixId, subs: [] } : null;
}

export const recommendedRelics = (catalog: RelicCatalog, recommended: RecommendedRelics | undefined): DraftRelic[] =>
  RELIC_SLOTS.flatMap((slot) => {
    const relic = recommendedRelic(catalog, slot, recommended);
    return relic ? [relic] : [];
  });

/* ---------- Reglas del servidor ---------- */

const where = (slot: RelicSlot) => RELIC_SLOT_LABEL[slot] ?? slot;

/** El aviso de una pieza que AstralMeta todavía no tiene: bloquea el guardado (el PUT la perdería). */
export const unknownPieceProblem = (slot: RelicSlot, id: number): BuildProblem => ({
  campo: `reliquias.${slot}.id`,
  mensaje: `La pieza de ${where(slot)} (${slot}) (id ${id}) todavía no está en el catálogo de AstralMeta.`,
});

function checkRelic(catalog: RelicCatalog, relic: DraftRelic, out: BuildProblem[]): void {
  const campo = `reliquias.${relic.slot}`;
  const label = where(relic.slot);
  const piece = pieceOf(catalog, relic.id);
  if (!piece) {
    out.push(unknownPieceProblem(relic.slot, relic.id));
    return;
  }
  if (piece.slot !== relic.slot) {
    out.push({ campo: `${campo}.id`, mensaje: `${label}: la pieza ${relic.id} es de ${where(piece.slot)}.` });
  }
  const levelOk = isInt(relic.level, 0, piece.maxLevel);
  if (!levelOk) {
    out.push({ campo: `${campo}.nivel`, mensaje: `${label}: una pieza de ${piece.rarity} estrellas va de +0 a +${piece.maxLevel}.` });
  }
  const main = mainOptions(catalog, piece).find((m) => m.affixId === relic.main);
  if (!main) {
    out.push({ campo: `${campo}.principal`, mensaje: `${label}: ese stat principal no existe para esta pieza. Elegí otro.` });
  }

  const mainProperty = main ? stripBase(main.property) : undefined;
  const subs = subOptions(catalog, piece);
  const seen = new Set<number>();
  for (const sub of relic.subs) {
    const campoSub = `${campo}.substats.${sub.affixId}`;
    const affix = subs.find((a) => a.affixId === sub.affixId);
    if (!affix) {
      out.push({ campo: campoSub, mensaje: `${label}: el substat ${sub.affixId} no existe para esta pieza.` });
      continue;
    }
    const name = affixLabel(affix);
    if (seen.has(sub.affixId)) {
      out.push({ campo: campoSub, mensaje: `${label}: ${name} está repetido.` });
      continue;
    }
    seen.add(sub.affixId);
    if (affix.property === mainProperty) {
      out.push({ campo: campoSub, mensaje: `${label}: ${name} ya es el stat principal. Cambiá uno de los dos.` });
    }
    if (!isInt(sub.count, 1, Number.MAX_SAFE_INTEGER)) {
      out.push({ campo: campoSub, mensaje: `${label}: ${name} tiene que aparecer al menos una vez.` });
    } else if (!isInt(sub.steps, 0, affix.stepsPerUpgrade * sub.count)) {
      out.push({ campo: campoSub, mensaje: `${label}: ese valor de ${name} no es posible en el juego.` });
    }
  }

  if (levelOk) {
    const budget = upgradeBudget(piece.rarity, relic.level, relic.subs);
    if (relic.subs.length > budget.maxSubs) {
      out.push({
        campo: `${campo}.substats`,
        mensaje: `${label}: a +${relic.level} una pieza de ${piece.rarity} estrellas tiene como mucho ${budget.maxSubs} ${budget.maxSubs === 1 ? "substat" : "substats"} y cargaste ${relic.subs.length}.`,
      });
    } else if (budget.used > budget.cap) {
      out.push({
        campo: `${campo}.substats`,
        mensaje: `${label}: los substats suman ${budget.used} mejoras y a +${relic.level} caben ${budget.cap}. Bajá las mejoras de un substat o subí el nivel de la pieza.`,
      });
    }
  }
}

/** Las reglas de las reliquias que el servidor aplica al guardar, con todos los problemas juntos. */
export function checkRelics(catalog: RelicCatalog, relics: readonly DraftRelic[]): BuildProblem[] {
  const out: BuildProblem[] = [];
  const slots = new Set<RelicSlot>();
  for (const relic of relics) {
    if (slots.has(relic.slot)) {
      out.push({ campo: `reliquias.${relic.slot}`, mensaje: `${where(relic.slot)}: va una sola pieza por ranura.` });
      continue;
    }
    slots.add(relic.slot);
    checkRelic(catalog, relic, out);
  }
  return out;
}

/* ---------- Cómo se ve ---------- */

const unknownStat = (affixId: number): PlayerStat => ({ affixId, noData: true, property: null, name: null, value: null, isPercent: null });

/**
 * La pieza con la forma que ya usan el escenario y los paneles. Una pieza que el catálogo no tiene se ve
 * con lo guardado (`stored`) y "sin datos": nunca se inventa su nombre ni sus valores.
 */
export function toRelicView(catalog: RelicCatalog, relic: DraftRelic, stored: PlayerRelic | undefined): PlayerRelic {
  const piece = pieceOf(catalog, relic.id);
  if (!piece) {
    const same = stored && stored.id === relic.id ? stored : undefined;
    return {
      slot: relic.slot,
      id: relic.id,
      noData: true,
      name: same?.name ?? null,
      rarity: same?.rarity ?? null,
      icon: same?.icon ?? null,
      level: relic.level,
      set: same?.set ?? null,
      main: same && same.main.affixId === relic.main ? same.main : unknownStat(relic.main),
      subs: relic.subs.map((sub) => {
        const saved = same?.subs.find((s) => s.affixId === sub.affixId && s.count === sub.count && s.upgrades === sub.steps);
        return saved ?? { ...unknownStat(sub.affixId), count: sub.count, upgrades: sub.steps };
      }),
    };
  }
  const set = setOf(catalog, piece.setId);
  const main = mainOptions(catalog, piece).find((m) => m.affixId === relic.main);
  const subs = subOptions(catalog, piece);
  return {
    slot: relic.slot,
    id: relic.id,
    noData: false,
    name: piece.name,
    rarity: piece.rarity,
    icon: piece.icon,
    level: relic.level,
    set: set ? { id: set.id, name: set.name, icon: set.icon, isPlanar: set.isPlanar } : null,
    main: main
      ? { affixId: main.affixId, noData: false, property: main.property, name: main.name, value: mainValue(main, relic.level), isPercent: main.isPercent }
      : unknownStat(relic.main),
    subs: relic.subs.map((sub) => {
      const affix = subs.find((a) => a.affixId === sub.affixId);
      const stat: PlayerStat = affix
        ? { affixId: affix.affixId, noData: false, property: affix.property, name: affix.name, value: subValue(affix, sub.count, sub.steps), isPercent: affix.isPercent }
        : unknownStat(sub.affixId);
      return { ...stat, count: sub.count, upgrades: sub.steps };
    }),
  };
}

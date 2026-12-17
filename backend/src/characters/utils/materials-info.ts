import type { Item } from '../../entities/items.entity.js';
import { toStarRailResUrl } from '../../common/star-rail-res.js';

export interface MaterialInfo {
  id: number;
  name: string;
  rarity: number;
  icon: string | null;
}

interface MaterialRef {
  item_id?: unknown;
}

interface PromotionLike {
  materials?: MaterialRef[] | null;
}

interface SkillTreeLike {
  levels?: { materials?: MaterialRef[] | null }[] | null;
}

function pushId(ids: Set<number>, value: unknown): void {
  if (typeof value === 'number' && Number.isInteger(value)) ids.add(value);
}

/** Junta (sin repetir) los item_id de los materiales de ascensión y de rastros. */
export function collectMaterialItemIds(
  promotions: PromotionLike[] | null | undefined,
  skillTrees: SkillTreeLike[] | null | undefined,
): number[] {
  const ids = new Set<number>();

  for (const promotion of promotions ?? []) {
    for (const material of promotion?.materials ?? []) pushId(ids, material?.item_id);
  }

  for (const tree of skillTrees ?? []) {
    for (const level of tree?.levels ?? []) {
      for (const material of level?.materials ?? []) pushId(ids, material?.item_id);
    }
  }

  return [...ids];
}

/** Arma el diccionario id -> datos del ítem y lista los ids pedidos que no vinieron en items. */
export function buildMaterialsInfo(
  ids: number[],
  items: Pick<Item, 'id' | 'name' | 'rarity' | 'icon'>[],
): { info: Record<number, MaterialInfo>; missing: number[] } {
  const byId = new Map(items.map((item) => [item.id, item]));
  const info: Record<number, MaterialInfo> = {};
  const missing: number[] = [];

  for (const id of ids) {
    const item = byId.get(id);
    if (!item) {
      if (!missing.includes(id)) missing.push(id);
      continue;
    }
    info[id] = {
      id: item.id,
      name: item.name,
      rarity: item.rarity,
      icon: toStarRailResUrl(item.icon),
    };
  }

  return { info, missing };
}

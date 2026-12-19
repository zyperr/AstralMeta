import type { ApiCharacterPromotion } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';

export interface PromotionMaterialDraft {
  item_id: number;
  quantity: number;
}

export interface PromotionDraft {
  ascension_level: number;
  hp_base: number;
  hp_step: number;
  atk_base: number;
  atk_step: number;
  def_base: number;
  def_step: number;
  spd_base: number;
  spd_step: number;
  taunt_base: number;
  taunt_step: number;
  crit_rate_base: number;
  crit_rate_step: number;
  crit_dmg_base: number;
  crit_dmg_step: number;
  materials: PromotionMaterialDraft[];
}

/** Arma los niveles de ascensión de un personaje; sin datos de promoción devuelve []. */
export function buildPromotions(promo: ApiCharacterPromotion | undefined): PromotionDraft[] {
  if (!promo || !promo.values) return [];

  return promo.values.map((val, index) => ({
    ascension_level: index,
    hp_base: val.hp.base,
    hp_step: val.hp.step,
    atk_base: val.atk.base,
    atk_step: val.atk.step,
    def_base: val.def.base,
    def_step: val.def.step,
    spd_base: val.spd.base,
    spd_step: val.spd.step,
    taunt_base: val.taunt.base,
    taunt_step: val.taunt.step,
    crit_rate_base: val.crit_rate.base,
    crit_rate_step: val.crit_rate.step,
    crit_dmg_base: val.crit_dmg.base,
    crit_dmg_step: val.crit_dmg.step,
    materials: (promo.materials[index] || []).map((mat) => ({
      item_id: Number(mat.id),
      quantity: mat.num,
    })),
  }));
}

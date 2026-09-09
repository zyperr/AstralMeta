// Representa el par de valores { base: 144, step: 7.2 }
interface ApiStat {
  base: number;
  step: number;
}

// Representa cada nivel de ascensión dentro del arreglo "values"
interface ApiPromotionValue {
  hp: ApiStat;
  atk: ApiStat;
  def: ApiStat;
  spd: ApiStat;
  taunt: ApiStat;
  crit_rate: ApiStat;
  crit_dmg: ApiStat;
}

// Representa un material individual { id: "2", num: 3200 }
interface ApiMaterial {
  id: string;
  num: number;
}

// Representa el objeto completo de un personaje en character_promotions.json
interface ApiCharacterPromotion {
  id: string;
  values: ApiPromotionValue[];
  materials: ApiMaterial[][]; // Es un arreglo de arreglos
}

export {
  type ApiStat,
  type ApiCharacterPromotion,
  type ApiPromotionValue,
  type ApiMaterial,

}
// --- PROMOCIONES ---
export interface ApiStat {
  base: number;
  step: number;
}

export interface ApiPromotionValue {
  hp: ApiStat;
  atk: ApiStat;
  def: ApiStat;
  spd: ApiStat;
  taunt: ApiStat;
  crit_rate: ApiStat;
  crit_dmg: ApiStat;
}

export interface ApiMaterial {
  id: number;
  num: number;
}

export interface ApiCharacterPromotion {
  id: number;
  values: ApiPromotionValue[];
  materials: ApiMaterial[][];
}

/** Eidolón de character_ranks.json (solo se usa el icono). */
export interface ApiCharacterRank {
  icon?: string;
}

// --- PERSONAJES ---
export interface ApiCharacter {
  id: number;
  name: string;
  rarity: number;
  path: string;
  element: string;
  max_sp: number | null;
  ranks: string[];
  skills: string[];
  skill_trees: string[];
  icon: string;
  preview: string;
  portrait: string;
}

// --- HABILIDADES (US-04) ---
export interface ApiSkill {
  id: number;
  name: string;
  max_level: number;
  element: string;
  type_text: string;
  effect_text: string;
  desc: string;
  params: number[][]; // La matriz JSONB
  icon: string;
}

// --- ÁRBOL DE HABILIDADES (US-04) ---
/** Nivel de un rastro: se conservan las claves extra de la API para guardarlas tal cual como JSONB. */
export interface ApiSkillTreeLevel {
  materials: ApiMaterial[];
  [key: string]: unknown;
}

export interface ApiSkillTree {
  id: number;
  max_level: number;
  anchor: string;
  pre_points: string[];
  levels: ApiSkillTreeLevel[];
  icon: string;
  name: string;
  desc: string;
  params: number[][];
}

// --- SETS DE RELIQUIAS (US-05) ---
export interface ApiRelicSet {
  id: string;
  name: string;
  desc: string[];
  properties: { type: string; value: number }[][];
  icon: string;
}

// --- ESTADÍSTICAS PRINCIPALES DE RELIQUIAS (US-05) ---
export interface ApiRelicMainAffix {
  affix_id: string;
  property: string;
  base: number;
  step: number;
}

export interface ApiRelicMainAffixGroup {
  id: string;
  affixes: Record<string, ApiRelicMainAffix>;
}

// --- SUBSTATS DE RELIQUIAS (US-16) ---
export interface ApiRelicSubAffix {
  affix_id: string;
  property: string;
  base: number;
  step: number;
  step_num: number;
}

export interface ApiRelicSubAffixGroup {
  id: string;
  affixes: Record<string, ApiRelicSubAffix>;
}

// Entrada de properties.json (solo lo que usamos)
export interface ApiProperty {
  type: string;
  name: string;
  percent: boolean;
}

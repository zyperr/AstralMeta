export interface DimbreathValue {
  Value: number;
}

export interface DimbreathSkillRow {
  SkillID: number;
  Level: number;
  ShowStanceList?: DimbreathValue[];
  SPBase?: DimbreathValue;
  BPNeed?: DimbreathValue;
  BPAdd?: DimbreathValue;
}

/** Fila de AvatarRankConfig.json (eidolones). Name y Desc son claves de texto, no hashes. */
export interface DimbreathRankRow {
  RankID: number;
  Rank: number;
  Name: string;
  Desc: string;
  SkillAddLevelList?: Record<string, number>;
  Param?: DimbreathValue[];
}

/** Fila de ItemConfigAvatar.json con el Hash ya convertido a string (ver parseHashesAsStrings). */
export interface DimbreathItemAvatarRow {
  ID: number;
  ItemBGDesc?: { Hash: string };
}

/** Fila de ItemConfig.json (solo ID y descripción) con el Hash ya convertido a string. */
export interface DimbreathItemConfigRow {
  ID: number;
  ItemDesc?: { Hash: string };
}

/** Fila de ExpType.json: Exp es el costo de pasar de `Level` al siguiente (el último nivel no lo trae). */
export interface DimbreathExpTypeRow {
  TypeID: number;
  Level: number;
  Exp?: number;
}

/** Fila de AvatarExpItemConfig.json: EXP que da cada libro de personaje. */
export interface DimbreathAvatarExpItemRow {
  ItemID: number;
  Exp: number;
}

/** Texto referenciado por hash (ya convertido a string, ver parseHashesAsStrings). */
export interface DimbreathHashText {
  Hash: string;
}

/** Fila de MappingInfo.json: una por (ID, WorldLevel); WorldLevel ausente = 0. */
export interface DimbreathMappingInfoRow {
  ID: number;
  WorldLevel?: number;
  Type?: string;
  FarmType?: string;
  Name?: DimbreathHashText;
  Desc?: DimbreathHashText;
  ShowMonsterList?: number[];
  DisplayItemList?: { ItemID: number; ItemNum?: number }[];
}

/** Fila de MonsterConfig.json (solo los campos que se usan). */
export interface DimbreathMonsterConfigRow {
  MonsterID: number;
  MonsterTemplateID: number;
  MonsterName?: DimbreathHashText;
  MonsterIntroduction?: DimbreathHashText;
  StanceWeakList?: string[];
  DamageTypeResistance?: DimbreathDamageResistance[];
}

/** Fila de MonsterDrop.json: repetida por WorldLevel. */
export interface DimbreathMonsterDropRow {
  MonsterTemplateID: number;
  WorldLevel?: number;
  DisplayItemList?: { ItemID: number }[];
}

/** Resistencia de un enemigo a un elemento (DamageTypeResistance de MonsterConfig.json). */
export interface DimbreathDamageResistance {
  DamageType: string;
  Value?: { Value?: number };
}

/** Fila de MonsterTemplateConfig.json (solo el rango). */
export interface DimbreathMonsterTemplateRow {
  MonsterTemplateID: number;
  Rank?: string;
  /** Figura del enemigo, p. ej. "SpriteOutput/MonsterFigure/Monster_1002011.png". */
  ImagePath?: string;
  /** Icono del enemigo (la carpeta se llama "MosterIcon" en el juego). */
  IconPath?: string;
}

/**
 * Fila de CocoonConfig.json (cálices, ecos y cavernas) o FarmElementConfig.json (sombras):
 * una por (MappingInfoID, WorldLevel); WorldLevel ausente = 0. Solo los campos que se usan.
 */
export interface DimbreathFarmConfigRow {
  ID?: number;
  WorldLevel?: number;
  MappingInfoID: number;
  StageID?: number;
  StageIDList?: number[];
  StaminaCost?: number;
}

/** Fila de StageConfig.json (solo el nivel de enemigo de cada stage). */
export interface DimbreathStageRow {
  StageID: number;
  Level?: number;
}

/** Fila de WorldDataConfig.json (solo el nombre del mundo). */
export interface DimbreathWorldRow {
  WorldName?: DimbreathHashText;
}

/** Fila de MazePlane.json (solo el nombre de la zona; algunas filas no lo traen). */
export interface DimbreathPlaneRow {
  PlaneName?: DimbreathHashText;
}

/**
 * Fila de RogueAreaConfig.json (mundos del Universo Simulado, una fila por dificultad).
 * Los hashes se leen como string (parseHashesAsStrings).
 */
export interface DimbreathRogueAreaRow {
  RogueAreaID: number;
  AreaProgress?: number;
  Difficulty: number;
  AreaNameID?: { Hash: string };
  /** Jefes del mundo: MonsterTemplateID -> valor. */
  DisplayMonsterMap?: Record<string, number>;
  /** Enemigos destacados del mundo: MonsterTemplateID -> valor. */
  DisplayMonsterMap2?: Record<string, number>;
}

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

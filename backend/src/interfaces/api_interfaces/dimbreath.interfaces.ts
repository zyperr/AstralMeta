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

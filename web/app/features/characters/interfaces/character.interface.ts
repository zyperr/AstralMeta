export interface CharacterBasic {
    id: number;
  name: string;
  rarity: number;
  path: string;
  element: string;
  max_sp: number | null;
  icon: string;
  preview: string;
  portrait: string;
}

export interface PaginatedCharacters {
  data: CharacterBasic[];
  meta: {
    total: number;  
    page: number;
    last_page:number;
  }
}
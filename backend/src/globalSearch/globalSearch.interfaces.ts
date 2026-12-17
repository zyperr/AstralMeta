export type SearchIndexItemType = 'character' | 'lightCone';

/** Entrada compacta del índice que la web filtra en el cliente. */
export interface SearchIndexItem {
  type: SearchIndexItemType;
  id: number;
  name: string;
  rarity: number;
  /** Ruta relativa tal como está en la base (p. ej. "icon/character/1102.png"). */
  icon: string;
  /** Valor crudo de la base (p. ej. "Rogue"). */
  path: string;
  /** Solo personajes; valor crudo (p. ej. "Quantum"). */
  element?: string;
}

export interface SearchIndexResponse {
  /** Fecha ISO en que se armó el índice. */
  generatedAt: string;
  items: SearchIndexItem[];
}

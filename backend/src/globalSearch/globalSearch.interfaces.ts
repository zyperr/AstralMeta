export type SearchIndexItemType = 'character' | 'lightCone' | 'material';

/** Entrada compacta del índice que la web filtra en el cliente. */
export interface SearchIndexItem {
  type: SearchIndexItemType;
  id: number;
  name: string;
  /** Personajes: 4-5; conos: 3-5; materiales: 1-5. */
  rarity: number;
  /**
   * Personajes y conos: ruta relativa tal como está en la base
   * (p. ej. "icon/character/1102.png"). Materiales: URL absoluta
   * (vía `toStarRailResUrl`) o cadena vacía si el ítem no tiene ícono.
   */
  icon: string;
  /** Solo personajes y conos; valor crudo (p. ej. "Rogue"). Los materiales no la llevan. */
  path?: string;
  /** Solo personajes; valor crudo (p. ej. "Quantum"). */
  element?: string;
  /** Solo materiales; valor crudo de la base (p. ej. "CommonMonsterDrop"). */
  subType?: string;
}

export interface SearchIndexResponse {
  /** Fecha ISO en que se armó el índice. */
  generatedAt: string;
  items: SearchIndexItem[];
}

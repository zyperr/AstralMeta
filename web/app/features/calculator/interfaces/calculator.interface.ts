import type {
  CharacterMaterialCosts,
  MaterialItem,
  MaterialPlan,
} from "../../../core/utils/character-materials";
import type { ElementId, PathId } from "../../../core/utils/game.meta";
import type { DomainType } from "../../../core/utils/material.meta";

/** Personaje básico tal como lo devuelve GET /characters. */
export interface CalculatorCharacterApi {
  id: number;
  name: string;
  rarity: number;
  path: string;
  element: string;
  icon: string;
}

export interface PaginatedCalculatorCharactersApi {
  data: CalculatorCharacterApi[];
  meta: { total: number; page: number; last_page: number };
}

/** Personaje disponible en el selector de la calculadora. */
export interface CalculatorCharacter {
  id: number;
  name: string;
  rarity: 4 | 5;
  element: ElementId;
  path: PathId;
  icon: string;
}

export interface DomainLocation {
  world: string;
  area: string;
}

/**
 * Mapa item_id -> dominios tal como lo devuelve GET /domains/item-sources.
 * Mantener sincronizado con backend/src/domains/domains.service.ts.
 */
export interface ItemSourcesApi {
  items: Record<
    string,
    {
      id: number;
      name: string;
      type: string;
      locations?: DomainLocation[];
    }[]
  >;
}

/** Dominio ya adaptado y sin duplicar regiones del mismo nombre. */
export interface ItemDomainSource {
  domainId: number;
  type: DomainType;
  name: string;
  shortName: string;
  locations: DomainLocation[];
}

/** Personaje seleccionado en el equipo (máximo 4) con sus costos y plan actual/objetivo. */
export interface TeamMember {
  character: CalculatorCharacter;
  costs: CharacterMaterialCosts;
  plan: MaterialPlan;
}

export interface DomainMaterialEntry {
  itemId: number;
  item: MaterialItem | null;
  quantity: number;
}

export interface DomainFarmGroup {
  key: string;
  type: DomainType | "OTHER";
  typeLabel: string;
  name: string;
  domainId: number | null;
  locations: DomainLocation[];
  items: DomainMaterialEntry[];
}

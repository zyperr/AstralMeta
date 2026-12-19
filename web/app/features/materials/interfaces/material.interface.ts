/** Subtipos de ítem que forman el catálogo de progresión (los que devuelve GET /items/materials). */
export type MaterialGroup =
  | "AvatarRank"
  | "CommonMonsterDrop"
  | "TracePath"
  | "WeeklyMonsterDrop"
  | "ComposeMaterial"
  | "AvatarExp"
  | "EquipmentExp"
  | "RelicExp";

/** Tipos de dominio donde se consiguen los materiales. */
export type DomainType =
  | "CALYX_GOLDEN"
  | "CALYX_CRIMSON"
  | "ECHO_OF_WAR"
  | "STAGNANT_SHADOW"
  | "CAVERN";

/** Los materiales tienen rareza de 1 a 5 (`Rarity` de core solo cubre 3 a 5). */
export type MaterialRarity = 1 | 2 | 3 | 4 | 5;

/**
 * Un material tal como lo devuelve GET /items/materials y GET /items/:id.
 * Mantener sincronizado con backend/src/items/items.service.ts.
 */
export interface MaterialApi {
  id: number;
  name: string;
  type: string;
  subType: string | null;
  rarity: number;
  /** URL absoluta. */
  icon: string | null;
  comeFrom: string[];
  /** Texto crudo del juego, con etiquetas (<unbreak>, <color=…>) y saltos de línea. */
  description: string | null;
}

/** Dominio que otorga el material (parte de GET /items/:id). */
export interface MaterialDomainApi {
  id: number;
  name: string;
  type: string;
  location: string | null;
  minWorldLevel: number;
  maxWorldLevel: number | null;
}

/** Enemigo que suelta el material (parte de GET /items/:id). */
export interface MaterialEnemyApi {
  id: number;
  name: string;
}

/** GET /items/:id: el material más sus dominios y enemigos. */
export interface MaterialDetailApi extends MaterialApi {
  domains: MaterialDomainApi[];
  enemies: MaterialEnemyApi[];
}

/** Respuesta paginada del backend (backend/src/interfaces/pagination). */
export interface PaginatedMaterials {
  data: MaterialApi[];
  meta: { total: number; page: number; last_page: number };
}

/** Lo que usa la pantalla (modelo interno). Se arma desde MaterialApi con un adaptador. */
export interface Material {
  id: number;
  name: string;
  group: MaterialGroup;
  rarity: MaterialRarity;
  /** URL del icono; si falta, se dibuja un marcador. */
  icon: string | null;
  comeFrom: string[];
  /** Texto crudo del juego; se limpia al mostrarlo con gameTextToParagraphs. */
  description: string | null;
}

export interface MaterialDomain {
  id: number;
  name: string;
  /** Región o ubicación; si la API no la trae, no se muestra. */
  location: string | null;
  minWorldLevel: number;
  maxWorldLevel: number | null;
}

/** Dominios del mismo tipo (Cáliz, Eco de la guerra…), en el orden de DOMAIN_ORDER. */
export interface MaterialDomainGroup {
  type: DomainType;
  domains: MaterialDomain[];
}

export interface MaterialEnemy {
  id: number;
  name: string;
}

export interface MaterialDetail extends Material {
  domainGroups: MaterialDomainGroup[];
  enemies: MaterialEnemy[];
}

/** Filtros del catálogo. Se reflejan en la URL (?q=&grupo=&rareza=). */
export interface MaterialFilters {
  query: string;
  group: MaterialGroup | null;
  rarity: MaterialRarity | null;
}

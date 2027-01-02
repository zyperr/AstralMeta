import type { ElementId, PathId, RelicSlot } from "../../../core/utils/game.meta";
import type { Gender } from "../../../core/utils/game-text";

/*
 * Contrato de la API de la US-16 (T4 y T5). Mantener sincronizado con
 * backend/src/playerCharacters/game-account.service.ts y personaje-vista.ts.
 * Los adaptadores reciben `unknown`: estos tipos documentan la forma que se espera, no la garantizan.
 */

export interface GameAccountApi {
  uid: string;
  apodo: string;
  nivel: number;
  verificadaEn: string;
  sincronizadaEn: string | null;
  proximaEn: string | null;
}

export interface PendingLinkApi {
  uid: string;
  codigo: string;
  venceEn: string;
}

/** GET /game-account. */
export interface GameAccountStateApi {
  cuenta: GameAccountApi | null;
  pendiente: PendingLinkApi | null;
}

/** Personaje cargado a mano que Enka reemplazó con otra build; `nombre` y `via` son null si el catálogo no lo tiene. */
export interface ReplacedApi {
  characterId: number;
  nombre: string | null;
  via: string | null;
}

/** POST /game-account/verify. */
export interface VerifyApi {
  cuenta: GameAccountApi;
  mostrados: boolean;
  guardados: number;
  reemplazados: ReplacedApi[];
}

/** POST /game-account/sync. */
export interface SyncApi {
  mostrados: boolean;
  guardados: number;
  reemplazados: ReplacedApi[];
  sincronizadoEn: string | null;
  proximaEn: string | null;
}

export interface ImagenesApi {
  icono: string;
  vista: string;
  retrato: string;
}

export interface StatApi {
  afijoId: number;
  sinDatos: boolean;
  propiedad: string | null;
  nombre: string | null;
  /** Valor crudo: 0.0616 es 6,16 %. */
  valor: number | null;
  esPorcentaje: boolean | null;
}

export interface ReliquiaVistaApi {
  ranura: string;
  id: number;
  sinDatos: boolean;
  nombre: string | null;
  rareza: number | null;
  icono: string | null;
  nivel: number;
  set: { id: number; nombre: string; icono: string; esPlanar: boolean } | null;
  principal: StatApi;
  substats: (StatApi & { cantidad: number; mejoras: number })[];
}

export interface PersonajeVistaApi {
  characterId: number;
  varianteId: number;
  origen: "enka" | "manual";
  creadoEn: string | null;
  actualizadoEn: string | null;
  sinDatos: boolean;
  nombre: string | null;
  rareza: number | null;
  via: string | null;
  elemento: string | null;
  imagen: ImagenesApi | null;
  nivel: number;
  ascension: number;
  eidolon: number;
  mejoradoId: number | null;
  trazas: { pointId: number; nivel: number }[];
  conoDeLuz: {
    id: number;
    sinDatos: boolean;
    nombre: string | null;
    rareza: number | null;
    via: string | null;
    imagen: ImagenesApi | null;
    nivel: number;
    ascension: number;
    superposicion: number;
  } | null;
  reliquias: ReliquiaVistaApi[];
}

/** Resultado de una Server Action: los datos nuevos, o el mensaje listo para mostrar. */
export type ActionOutcome<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: string;
      codigo?: string;
      retryAfter?: number;
      /** Un `build_invalida` del servidor: cada problema con el campo que hay que corregir. */
      errors?: { campo: string; mensaje: string }[];
    };

/* ---------- Modelo de pantalla ---------- */

export interface GameAccount {
  uid: string;
  nickname: string;
  level: number;
  verifiedAt: string;
  /** null si nunca se sincronizó (la vitrina estaba vacía al verificar). */
  syncedAt: string | null;
  /** ISO desde el que se puede volver a sincronizar. */
  nextSyncAt: string | null;
}

export interface PendingLink {
  uid: string;
  code: string;
  expiresAt: string;
}

export interface GameAccountState {
  account: GameAccount | null;
  pending: PendingLink | null;
}

export interface ReplacedCharacter {
  characterId: number;
  name: string | null;
}

export interface SyncOutcome {
  /** false: el showcase está vacío u oculto y no se cambió nada. */
  shown: boolean;
  saved: number;
  /** Personajes cargados a mano que Enka reemplazó con otra build. */
  replaced: ReplacedCharacter[];
  syncedAt: string | null;
  nextSyncAt: string | null;
}

export interface VerifyOutcome {
  account: GameAccount;
  shown: boolean;
  saved: number;
  replaced: ReplacedCharacter[];
}

export type DataSource = "enka" | "manual";

export interface PlayerStat {
  affixId: number;
  /** El catálogo no tiene este afijo: se muestra "Sin datos todavía". */
  noData: boolean;
  property: string | null;
  name: string | null;
  value: number | null;
  isPercent: boolean | null;
}

export interface PlayerSubStat extends PlayerStat {
  /** Veces que salió el substat en la pieza. */
  count: number;
  upgrades: number;
}

export interface PlayerRelic {
  slot: RelicSlot;
  id: number;
  noData: boolean;
  name: string | null;
  rarity: number | null;
  icon: string | null;
  level: number;
  set: { id: number; name: string; icon: string | null; isPlanar: boolean } | null;
  main: PlayerStat;
  subs: PlayerSubStat[];
}

export interface PlayerLightCone {
  id: number;
  noData: boolean;
  name: string | null;
  rarity: number | null;
  icon: string | null;
  level: number;
  promotion: number;
  superimposition: number;
}

export interface PlayerCharacter {
  id: number;
  variantId: number;
  /** Trazacaminos: impar masculino, par femenino (R19). */
  gender: Gender;
  source: DataSource;
  createdAt: string | null;
  updatedAt: string | null;
  noData: boolean;
  name: string | null;
  rarity: number | null;
  path: PathId | null;
  element: ElementId | null;
  icon: string | null;
  portrait: string | null;
  level: number;
  promotion: number;
  eidolon: number;
  enhancedId: number | null;
  traces: { pointId: number; level: number }[];
  lightCone: PlayerLightCone | null;
  /** En el orden de las ranuras; puede faltar alguna. */
  relics: PlayerRelic[];
}

/* ---------- Catálogo público (GET /characters/:id), solo lo que usa el detalle ---------- */

export interface CatalogTrace {
  id: number;
  anchor: number;
  preIds: number[];
  maxLevel: number;
  name: string | null;
  desc: string | null;
  params: number[];
  icon: string | null;
  /** Ascensión mínima para desbloquearlo. */
  requiredPromotion: number;
  /** Requisito de cada nivel (`levels[n - 1]`), para el editor. */
  levels?: { level: number; promotion: number }[];
  properties: { type: string; value: number }[];
}

export interface CatalogEidolon {
  rank: number;
  name: string;
  desc: string;
  params: number[];
  icon: string | null;
}

export interface CharacterCatalog {
  traces: CatalogTrace[];
  eidolons: CatalogEidolon[];
}

import type {
  PlayerCharacterTrace,
  PlayerRelicSubAffix,
  RelicSlot,
} from '../playerCharacters/player-characters.constants.js';

/** Reliquia ya traducida a las columnas de `player_relics`. */
export interface EnkaRelic {
  slot: RelicSlot;
  relic_id: number;
  level: number;
  main_affix_id: number;
  sub_affixes: PlayerRelicSubAffix[];
}

/** Personaje ya traducido a las columnas de `player_characters`. */
export interface EnkaCharacter {
  // Id que existe en `characters` (en el Trazacaminos, el impar).
  character_id: number;
  // `avatarId` original, para elegir la imagen.
  variant_id: number;
  level: number;
  promotion: number;
  eidolon: number;
  enhanced_id: number | null;
  traces: PlayerCharacterTrace[];
  // Los cuatro del cono son null o los cuatro tienen valor.
  light_cone_id: number | null;
  light_cone_level: number | null;
  light_cone_promotion: number | null;
  light_cone_superimposition: number | null;
  relics: EnkaRelic[];
}

/** Modelo propio que devuelve `EnkaClient.showcase`. */
export interface EnkaShowcase {
  uid: string;
  apodo: string;
  nivel: number;
  // Falta en la respuesta de Enka con la firma del juego vacía.
  firma: string | null;
  // Acotado entre 60 y 3600 segundos.
  ttlSegundos: number;
  // `isDisplayAvatar`: false si el jugador oculta sus personajes.
  mostrados: boolean;
  personajes: EnkaCharacter[];
}

import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { PlayerCharacter } from './player-character.entity.js';
import type {
  PlayerDataSource,
  PlayerRelicSubAffix,
  RelicSlot,
} from './player-characters.constants.js';

/**
 * Reliquia que lleva un personaje guardado. Los valores de los stats no se
 * guardan: se calculan con el catálogo al leer (`relic_main_affixes` y
 * `relic_sub_affixes`). Sin claves foráneas a los catálogos (R18).
 */
@Entity('player_relics')
@Unique('player_relics_character_slot_unique', ['player_character_id', 'slot'])
@Check(
  'player_relics_slot_check',
  `slot IN ('HEAD', 'HAND', 'BODY', 'FOOT', 'NECK', 'OBJECT')`,
)
@Check('player_relics_level_check', 'level BETWEEN 0 AND 15')
@Check('player_relics_source_check', `source IN ('enka', 'manual')`)
@Check(
  'player_relics_sub_affixes_check',
  `jsonb_typeof(sub_affixes) = 'array' AND jsonb_array_length(sub_affixes) <= 4`,
)
export class PlayerRelic {
  // Mismo criterio que User.id (ver el comentario en user.entity.ts).
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'gen_random_uuid()',
    generated: 'increment',
    primaryKeyConstraintName: 'player_relics_pkey',
  })
  id: string;

  @Column({ type: 'uuid' })
  player_character_id: string;

  @ManyToOne(() => PlayerCharacter, (character) => character.relics, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'player_character_id',
    foreignKeyConstraintName: 'player_relics_character_fk',
  })
  player_character?: Relation<PlayerCharacter>;

  @Column({ type: 'text' })
  slot: RelicSlot;

  // Id de la pieza en `relics`.
  @Column({ type: 'int' })
  relic_id: number;

  @Column({ type: 'int' })
  level: number;

  // Afijo (`affix_id`) del grupo `relics.mainAffixId` de la pieza.
  @Column({ type: 'int' })
  main_affix_id: number;

  // `[{ affix_id, count, steps }]`, hasta 4.
  @Column({ type: 'jsonb' })
  sub_affixes: PlayerRelicSubAffix[];

  @Column({ type: 'text' })
  source: PlayerDataSource;
}

import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { User } from '../users/user.entity.js';
import { PlayerRelic } from './player-relic.entity.js';
import type {
  PlayerCharacterTrace,
  PlayerDataSource,
} from './player-characters.constants.js';

/**
 * Personaje guardado de un jugador (de Enka o cargado a mano). Los ids del
 * catálogo se guardan sin clave foránea: un personaje, cono o pieza que todavía
 * no tenemos se muestra como "Sin datos todavía" (R18).
 */
@Entity('player_characters')
@Unique('player_characters_user_character_unique', ['user_id', 'character_id'])
@Check('player_characters_source_check', `source IN ('enka', 'manual')`)
@Check('player_characters_level_check', 'level BETWEEN 1 AND 80')
@Check('player_characters_promotion_check', 'promotion BETWEEN 0 AND 6')
@Check('player_characters_eidolon_check', 'eidolon BETWEEN 0 AND 6')
@Check('player_characters_traces_check', `jsonb_typeof(traces) = 'array'`)
@Check(
  'player_characters_light_cone_check',
  `(light_cone_id IS NULL AND light_cone_level IS NULL AND light_cone_promotion IS NULL AND light_cone_superimposition IS NULL) OR (light_cone_id IS NOT NULL AND light_cone_level IS NOT NULL AND light_cone_promotion IS NOT NULL AND light_cone_superimposition IS NOT NULL)`,
)
@Check(
  'player_characters_light_cone_ranges',
  `light_cone_level BETWEEN 1 AND 80 AND light_cone_promotion BETWEEN 0 AND 6 AND light_cone_superimposition BETWEEN 1 AND 5`,
)
export class PlayerCharacter {
  // Mismo criterio que User.id (ver el comentario en user.entity.ts).
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'gen_random_uuid()',
    generated: 'increment',
    primaryKeyConstraintName: 'player_characters_pkey',
  })
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'player_characters_user_fk',
  })
  user?: Relation<User>;

  // Id que existe en `characters`. En el Trazacaminos, el impar.
  @Column({ type: 'int' })
  character_id: number;

  // `avatarId` original (elige la imagen: impar masculino, par femenino).
  @Column({ type: 'int' })
  variant_id: number;

  @Column({ type: 'text' })
  source: PlayerDataSource;

  @Column({ type: 'int' })
  level: number;

  @Column({ type: 'int' })
  promotion: number;

  @Column({ type: 'int' })
  eidolon: number;

  // Id de la versión mejorada del personaje, si la tiene.
  @Column({ type: 'int', nullable: true })
  enhanced_id: number | null;

  // `[{ point_id, level }]` con los ids de `character_skill_trees`.
  @Column({ type: 'jsonb' })
  traces: PlayerCharacterTrace[];

  // Cono de luz: los cuatro campos son null o los cuatro tienen valor.
  @Column({ type: 'int', nullable: true })
  light_cone_id: number | null;

  @Column({ type: 'int', nullable: true })
  light_cone_level: number | null;

  @Column({ type: 'int', nullable: true })
  light_cone_promotion: number | null;

  @Column({ type: 'int', nullable: true })
  light_cone_superimposition: number | null;

  @OneToMany(() => PlayerRelic, (relic) => relic.player_character)
  relics?: Relation<PlayerRelic[]>;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

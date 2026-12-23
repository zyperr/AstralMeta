import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Character } from '../entities/character.entity.js';
import type { MainStatSlot } from './builds.constants.js';

/**
 * Estadística principal recomendada de un personaje para una ranura de
 * reliquia. No depende del set: en el juego la principal es de la pieza,
 * no del set. Una ranura admite varias opciones equivalentes, ordenadas por `position`.
 */
@Entity('character_main_stats')
@Unique(['character_id', 'slot', 'position'])
export class CharacterMainStat {
  @PrimaryColumn({ type: 'int' })
  character_id: number;

  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character: Relation<Character>;

  @PrimaryColumn({ type: 'varchar', length: 10 })
  slot: MainStatSlot;

  // Tipo de propiedad del juego (p. ej. `CriticalChanceBase`)
  @PrimaryColumn({ type: 'varchar', length: 60 })
  property: string;

  // Orden de la opción dentro de la ranura (1..3)
  @Column({ type: 'int' })
  position: number;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

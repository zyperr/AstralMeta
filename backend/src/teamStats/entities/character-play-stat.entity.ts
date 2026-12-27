import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Character } from '../../entities/character.entity.js';

/** Velocidad y recuperación de energía habituales de un personaje (builds.json). */
@Entity('character_play_stats')
export class CharacterPlayStat {
  @PrimaryColumn({ type: 'int' })
  character_id: number;
  @OneToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character: Relation<Character>;

  @Column({ type: 'double precision', nullable: true })
  speed: number | null;

  // Porcentaje ya multiplicado (24.4 = 24,4 %)
  @Column({ type: 'double precision', nullable: true })
  energy_regen: number | null;
}

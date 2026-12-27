import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Character } from '../../entities/character.entity.js';
import type { TeamGroup } from '../utils/team-stats-parsers.js';

/**
 * Un equipo de 4 personajes de la Memoria del Caos en un grupo de eidolones del equipo
 * (E0, E1_E2, E3_E6). Los personajes van en el orden de la fuente.
 */
@Entity('team_usages')
export class TeamUsage {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'varchar', length: 5 })
  eidolon_group: TeamGroup;

  @Index('idx_team_usages_character_1')
  @Column({ type: 'int' })
  character_1_id: number;
  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_1_id' })
  character_1: Relation<Character>;

  @Index('idx_team_usages_character_2')
  @Column({ type: 'int' })
  character_2_id: number;
  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_2_id' })
  character_2: Relation<Character>;

  @Index('idx_team_usages_character_3')
  @Column({ type: 'int' })
  character_3_id: number;
  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_3_id' })
  character_3: Relation<Character>;

  @Index('idx_team_usages_character_4')
  @Column({ type: 'int' })
  character_4_id: number;
  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_4_id' })
  character_4: Relation<Character>;

  // Porcentaje de todos los jugadores de la muestra (1.91 = 1,91 %)
  @Column({ type: 'double precision' })
  usage: number;

  // Rondas promedio; null = la fuente no tiene dato (99,99)
  @Column({ type: 'double precision', nullable: true })
  avg_rounds: number | null;
}

import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Character } from '../../entities/character.entity.js';
import type { TeamGroup } from '../utils/team-stats-parsers.js';

/** Compañero de un personaje en un grupo de eidolones del equipo (duo_usages.json). */
@Entity('character_partners')
export class CharacterPartner {
  @PrimaryColumn({ type: 'int' })
  character_id: number;
  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character: Relation<Character>;

  @Index('idx_character_partners_partner')
  @PrimaryColumn({ type: 'int' })
  partner_id: number;
  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'partner_id' })
  partner: Relation<Character>;

  @PrimaryColumn({ type: 'varchar', length: 5 })
  eidolon_group: TeamGroup;

  // Porcentaje de los equipos del personaje en que aparece el compañero
  @Column({ type: 'double precision' })
  rate: number;

  @Column({ type: 'double precision', nullable: true })
  avg_rounds: number | null;

  // Cantidad de usos en que se basa el porcentaje
  @Column({ type: 'int' })
  uses: number;
}

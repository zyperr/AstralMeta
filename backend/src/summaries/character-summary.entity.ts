import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { MAX_PATCH_LENGTH } from '../common/patch.js';
import { Character } from '../entities/character.entity.js';

/** Pros y contras curados de un personaje, con el parche en el que se escribieron. */
@Entity('character_summaries')
export class CharacterSummary {
  @PrimaryColumn({ type: 'int' })
  character_id: number;

  // Sin lado inverso en Character: el sync de personajes no debe conocer esta tabla.
  @OneToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character: Relation<Character>;

  @Column({ type: 'text', array: true })
  pros: string[];

  @Column({ type: 'text', array: true })
  cons: string[];

  @Column({ type: 'varchar', length: MAX_PATCH_LENGTH })
  patch: string;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

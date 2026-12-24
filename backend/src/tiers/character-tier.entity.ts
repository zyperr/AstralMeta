import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { MAX_PATCH_LENGTH } from '../common/patch.js';
import { Character } from '../entities/character.entity.js';
import { TIER_MODES, TIER_RANKS } from './tier.constants.js';
import type { TierMode, TierRank } from './tier.constants.js';

/** Posición de un personaje en la tier list de un modo de juego. */
@Entity('character_tiers')
@Unique(['character_id', 'mode'])
export class CharacterTier {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  character_id: number;

  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character: Relation<Character>;

  @Column({ type: 'enum', enum: TIER_MODES })
  mode: TierMode;

  @Column({ type: 'enum', enum: TIER_RANKS })
  tier: TierRank;

  // Orden dentro del tier (menor = primero).
  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'varchar', length: MAX_PATCH_LENGTH })
  patch: string;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

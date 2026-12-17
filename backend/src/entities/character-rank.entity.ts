import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn, type Relation } from 'typeorm';
import { Character } from './character.entity.js';

// Eidolón de un personaje (Dimbreath, AvatarRankConfig + TextMapES)
@Entity('character_ranks')
export class CharacterRank {
  // RankID de la fuente (p. ej. 110201)
  @PrimaryColumn({ type: 'int' })
  id: number;

  // Número de eidolón (1 a 6)
  @Column({ type: 'int' })
  rank: number;

  @Column({ type: 'varchar' })
  name: string;

  // Texto crudo con marcadores (#1[i]%, <unbreak>, {F#..}{M#..}); la web los resuelve
  @Column({ type: 'text' })
  desc: string;

  @Column({ type: 'jsonb', default: [] })
  params: number[];

  @Column({ type: 'text' })
  icon: string;

  // SkillAddLevelList: habilidad -> niveles que suma. Se guarda para uso futuro.
  @Column({ type: 'jsonb', default: {} })
  level_up_skills: Record<string, number>;

  @ManyToOne(() => Character, (character) => character.ranks, {
    onDelete: 'CASCADE',
    orphanedRowAction: 'delete',
  })
  @JoinColumn({ name: 'character_id' })
  character?: Relation<Character>;
}

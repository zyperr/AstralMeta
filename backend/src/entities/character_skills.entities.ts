import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn, type Relation } from 'typeorm';
import { Character } from './character.entity.js'; 

@Entity('character_skills')
export class CharacterSkill {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'int' })
  max_level: number;

  @Column({ type: 'varchar' })
  element: string;

  @Column({ type: 'varchar' })
  type_text: string;

  @Column({ type: 'varchar' })
  effect_text: string;

  @Column({ type: 'text' })
  desc: string;

  // jsonb es ideal en PostgreSQL para guardar matrices como [[0.5], [0.6]]
  @Column({ type: 'jsonb', default: [] })
  params: number[][]; 

  @Column({ type: 'varchar', nullable:true})
  icon: string | null ;

  @ManyToOne(() => Character, (character) => character.skills, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character?: Relation<Character>;
}
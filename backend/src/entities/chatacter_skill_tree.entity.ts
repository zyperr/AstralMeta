import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn, type Relation } from 'typeorm';
import { Character } from './character.entity.js'; 

@Entity('character_skill_trees')
export class CharacterSkillTree {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'int' })
  max_level: number;

  @Column({ type: 'varchar' })
  anchor: string; // Ej: "Point01", clave para dibujar en el frontend

  // Guardamos las dependencias previas como un arreglo nativo
  @Column({ type: 'int', array: true, default: [] })
  pre_points: number[]; 

  @Column({ type: 'jsonb', default: [] })
  levels: any[]; // Aquí va la información de materiales y requisitos por nivel

  @Column({ type: 'varchar', nullable: true })
  icon: string;

  @ManyToOne(() => Character, (character) => character.skill_trees, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character?: Relation<Character>;
}
import { Entity, PrimaryColumn, Column, ManyToOne, JoinColumn, type Relation } from 'typeorm';
import { Character } from './character.entity.js';
import type { ApiSkillTreeLevel } from '../interfaces/api_interfaces/star-rail-api.interfaces.js';

/** Nivel de un rastro tal como se guarda: los materiales ya vienen convertidos a { item_id, quantity }. */
export type SkillTreeLevel = Omit<ApiSkillTreeLevel, 'materials'> & {
  materials: { item_id: number; quantity: number }[];
};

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
  levels: SkillTreeLevel[]; // Aquí va la información de materiales y requisitos por nivel

  @Column({ type: 'varchar', nullable: true })
  icon: string | null;

  // name, desc y params quedan vacíos (null, null y []) hasta volver a sincronizar los personajes
  @Column({ type: 'varchar', nullable: true })
  name: string | null;

  // Texto crudo con marcadores (#1[i]); la web los resuelve con params
  @Column({ type: 'text', nullable: true })
  desc: string | null;

  @Column({ type: 'jsonb', default: [] })
  params: number[][];

  @ManyToOne(() => Character, (character) => character.skill_trees, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character?: Relation<Character>;
}
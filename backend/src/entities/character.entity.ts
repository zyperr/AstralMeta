import {Entity,PrimaryColumn,Column, OneToMany,type Relation } from 'typeorm'
import { CharacterPromotion } from './character-promotion.entity.js';
import { CharacterSkill } from './character_skills.entities.js'; 
import { CharacterSkillTree } from './chatacter_skill_tree.entity.js';
import { CharacterRank } from './character-rank.entity.js';

@Entity('characters')
export class Character {
  @PrimaryColumn({ type: 'int'})
  id: number;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'int' })
  rarity: number;

  @Column({ type: 'varchar', length: 50 })
  path: string;

  @Column({ type: 'varchar', length: 50 })
  element: string;

  @Column({type:"int",nullable: true})
  max_sp: number |null;

  // Introducción corta (ItemConfigAvatar -> TextMapES). select:false para que la lista
  // y el índice del buscador no la traigan; getById la pide aparte.
  @Column({ type: 'text', nullable: true, select: false })
  intro: string | null;

  // skills
  @OneToMany(() => CharacterSkill, (skill) => skill.character, { cascade: true })
  skills: Relation<CharacterSkill>[];

  @OneToMany(() => CharacterSkillTree, (tree) => tree.character, { cascade: true })
  skill_trees: Relation<CharacterSkillTree>[];

  // eidolones
  @OneToMany(() => CharacterRank, (rank) => rank.character, { cascade: true })
  ranks: Relation<CharacterRank>[];

  //images
  @Column({type:'text'})
  icon: string
  @Column({type:'text'})
  preview: string
  @Column({type:'text'})
  portrait: string

  // imágenes del par alternativo del Trazacaminos (género opuesto)
  @Column({ type: 'text', nullable: true })
  alt_icon: string | null;
  @Column({ type: 'text', nullable: true })
  alt_preview: string | null;
  @Column({ type: 'text', nullable: true })
  alt_portrait: string | null;


  @OneToMany(() => CharacterPromotion, (promotion) => promotion.character, { cascade: true })
promotions: Relation<CharacterPromotion>[];

}
    
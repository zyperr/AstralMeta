import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany,type Relation } from 'typeorm';
import { Character } from './character.entity.js';
import { PromotionMaterial } from './promotion-material.entity.js';

@Entity('character_promotions')
export class CharacterPromotion {
  @PrimaryGeneratedColumn({ type: 'int'})
  id: number;

  @Column({ type: 'int' })
  ascension_level: number; // Representa el índice (0 al 6)

  // Usamos 'float' porque valores como crit_rate vienen en decimales (ej: 0.05)
  @Column({ type: 'float' }) hp_base: number;
  @Column({ type: 'float' }) hp_step: number;
  
  @Column({ type: 'float' }) atk_base: number;
  @Column({ type: 'float' }) atk_step: number;
  
  @Column({ type: 'float' }) def_base: number;
  @Column({ type: 'float' }) def_step: number;
  
  @Column({ type: 'float' }) spd_base: number;
  @Column({ type: 'float' }) spd_step: number;

  @Column({ type: 'float' }) taunt_base: number;
  @Column({ type: 'float' }) taunt_step: number;

  @Column({ type: 'float' }) crit_rate_base: number;
  @Column({ type: 'float' }) crit_rate_step: number;

  @Column({ type: 'float' }) crit_dmg_base: number;
  @Column({ type: 'float' }) crit_dmg_step: number;

  // Relación: Muchos niveles de ascensión pertenecen a 1 solo Personaje
  @ManyToOne(() => Character, (character) => character.promotions, {
    onDelete: 'CASCADE',
    nullable: false,
    orphanedRowAction: 'delete',
  })
  @JoinColumn({ name: 'character_id' })
  character: Relation<Character>;

  // Relación hacia los materiales que pide este nivel específico
  @OneToMany(() => PromotionMaterial, (material) => material.promotion, { cascade: true })
  materials: Relation<PromotionMaterial>[];
}
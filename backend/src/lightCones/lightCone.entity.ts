import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('light-cones')
export class LightCones {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'int' })
  rarity: number;

  @Column({ type: 'varchar', length: 150 })
  path: string;

  @Column({ type: 'string' })
  desc: string;

  @Column({ type: 'text' })
  icon: string;
  @Column({ type: 'text' })
  preview: string;
  @Column({ type: 'text' })
  portrait: string;

  @Column({ type: 'varchar', length: 150, nullable: true })
  skillName: string;

  @Column({ type: 'text', nullable: true })
  skillDesc: string;

  // --- LOS OBJETOS COMPLETOS CON LA MATEMÁTICA ---
  @Column({ type: 'jsonb', default: {} })
  superimpositions: any;

  @Column({ type: 'jsonb', default: {} })
  promotions: any;
}

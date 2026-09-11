import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity('light_cones')
export class LightCone {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'int' })
  rarity: number;

  @Column({ type: 'varchar', length: 100 })
  path: string;
  
  @Column({ type: 'text' })
  desc: string;
  
  @Column({ type: 'text' })
  icon: string;

  @Column({ type: 'text', nullable: true })
  portrait: string;

  // --- LAS DOS COLUMNAS NUEVAS ---
  
  @Column({ type: 'jsonb', default: {} })
  superimpositions: any;

  @Column({ type: 'jsonb', default: {} })
  promotions: any;
}
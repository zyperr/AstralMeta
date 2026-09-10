import { Entity, PrimaryColumn, Column } from 'typeorm';

@Entity('relics')
export class Relic {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'int' })
  setId: number;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'int' }) // Nueva columna
  rarity: number;

  @Column({ type: 'varchar', length: 50 })
  type: string;

  @Column({ type: 'int' }) 
  maxLevel: number;

  // Los hacemos nullable por si algún objeto raro del juego no tiene afijo
@Column({ type: 'int', nullable: true })
  mainAffixId: number;

  @Column({ type: 'int', nullable: true })
  subAffixId: number;  

  @Column({ type: 'text' })
  icon: string;
}
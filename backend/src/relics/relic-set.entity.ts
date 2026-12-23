import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Bonus fijo de un set (por ejemplo `{ type: 'AttackAddedRatio', value: 0.12 }`). */
export interface RelicSetProperty {
  type: string;
  value: number;
}

@Entity('relic_sets')
export class RelicSet {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'text' })
  desc_two: string;

  // Null en los ornamentos planetarios (solo tienen bonus de 2 piezas)
  @Column({ type: 'text', nullable: true })
  desc_four: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  properties_two: RelicSetProperty[];

  // Null en planares; [] si el bonus de 4 piezas es condicional (solo texto)
  @Column({ type: 'jsonb', nullable: true })
  properties_four: RelicSetProperty[] | null;

  @Column({ type: 'text' })
  icon: string;

  @Column({ type: 'boolean' })
  is_planar: boolean;
}

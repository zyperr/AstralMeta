import { Column, Entity, PrimaryColumn } from 'typeorm';

/** EXP necesaria para pasar de `level` al siguiente, según ExpType.json de Dimbreath. */
@Entity('exp_levels')
export class ExpLevel {
  @PrimaryColumn({ type: 'int' })
  type_id: number;

  @PrimaryColumn({ type: 'int' })
  level: number;

  // Null en el último nivel (no hay siguiente).
  @Column({ type: 'int', nullable: true })
  exp: number | null;
}

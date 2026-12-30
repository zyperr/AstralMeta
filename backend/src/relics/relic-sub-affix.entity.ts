import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Substat posible de una reliquia (`relic_sub_affixes.json`). El valor es
 * `base × cantidad + step × mejoras`; cada mejora suma de 0 a `step_num` pasos.
 */
@Entity('relic_sub_affixes')
export class RelicSubAffix {
  // Grupo de substats (lo trae `Relic.subAffixId`)
  @PrimaryColumn({ type: 'int' })
  group_id: number;

  @PrimaryColumn({ type: 'int' })
  affix_id: number;

  // Tipo de propiedad sin el sufijo `Base` (como la nombra Enka)
  @Column({ type: 'varchar', length: 60 })
  property: string;

  // Nombre en español de `properties.json`
  @Column({ type: 'varchar', length: 120 })
  name: string;

  @Column({ type: 'boolean' })
  is_percent: boolean;

  @Column({ type: 'double precision' })
  base: number;

  @Column({ type: 'double precision' })
  step: number;

  @Column({ type: 'int' })
  step_num: number;
}

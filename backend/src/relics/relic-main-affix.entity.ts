import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Estadística principal posible de una reliquia (`relic_main_affixes.json`).
 * El valor a nivel L es `base + step × L`.
 */
@Entity('relic_main_affixes')
export class RelicMainAffix {
  // Grupo de estadísticas (lo trae `Relic.mainAffixId`)
  @PrimaryColumn({ type: 'int' })
  group_id: number;

  @PrimaryColumn({ type: 'int' })
  affix_id: number;

  // Tipo de propiedad del juego (p. ej. `AttackDelta`, `FireAddedRatio`)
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
}

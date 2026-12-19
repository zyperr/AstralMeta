import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { Item } from '../../entities/items.entity.js';
import { Domain } from './domain.entity.js';

/** Ítem que suelta un dominio y el rango de nivel de equilibrio en que lo hace. */
@Entity('domain_items')
export class DomainItem {
  @PrimaryColumn({ type: 'int' })
  domain_id: number;

  @PrimaryColumn({ type: 'int' })
  item_id: number;

  @ManyToOne(() => Domain, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'domain_id' })
  domain: Relation<Domain>;

  @ManyToOne(() => Item, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item: Relation<Item>;

  @Column({ type: 'int' })
  min_world_level: number;

  // null = sigue disponible hasta el último nivel de equilibrio con datos.
  @Column({ type: 'int', nullable: true })
  max_world_level: number | null;
}

import { Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { Item } from '../../entities/items.entity.js';
import { Enemy } from './enemy.entity.js';

/** Ítem que suelta un enemigo, según MonsterDrop.json de Dimbreath. */
@Entity('enemy_items')
export class EnemyItem {
  @PrimaryColumn({ type: 'int' })
  enemy_id: number;

  @PrimaryColumn({ type: 'int' })
  item_id: number;

  @ManyToOne(() => Enemy, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enemy_id' })
  enemy: Relation<Enemy>;

  @ManyToOne(() => Item, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item: Relation<Item>;
}

import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { Item } from '../../entities/items.entity.js';

/** Material que da EXP (libros de personaje), según AvatarExpItemConfig.json de Dimbreath. */
@Entity('exp_materials')
export class ExpMaterial {
  @PrimaryColumn({ type: 'int' })
  item_id: number;

  @ManyToOne(() => Item, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'item_id' })
  item: Relation<Item>;

  @Column({ type: 'int' })
  exp: number;

  // 1 = libros de personaje. Los conos de luz usarían otro valor en el futuro.
  @Column({ type: 'int' })
  type_id: number;
}

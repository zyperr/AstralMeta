import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, type Relation } from 'typeorm';
import { CharacterPromotion } from './character-promotion.entity.js';
import { Item } from './items.entity.js';
// import { Item } from '../../items/entities/item.entity.js'; <-- cuando este la tabla implementar
@Entity('promotion_materials')
export class PromotionMaterial {
  @PrimaryGeneratedColumn({ type: 'int'})
  id: number;

  @Column({ type: 'int' })
  quantity: number; // El "num" del JSON (ej: 3200 créditos)

  // Dejamos la columna lista. Mauri la usará como Foreign Key.
  @Column({ type: 'int' })
  item_id: number; // El "id" del JSON (ej: 111011)

  @ManyToOne(() => CharacterPromotion, (promotion) => promotion.materials, {
    onDelete: 'CASCADE',
    nullable: false,
    orphanedRowAction: 'delete',
  })
  @JoinColumn({ name: 'promotion_id' })
  promotion: Relation<CharacterPromotion>;

  //todo: actualizar esto cuando la tabla este creada
  
  @ManyToOne(() => Item, {onDelete: 'CASCADE'})
  @JoinColumn({ name: 'item_id' })
  item: Item;
}
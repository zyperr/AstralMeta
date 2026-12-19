import { Entity, Column, PrimaryColumn } from 'typeorm';

@Entity('items')
export class Item {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  @Column({ type: 'varchar', length: 100 })
  type: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  subType: string | null;

  @Column({ type: 'int' })
  rarity: number;

  @Column({ type: 'text', nullable: true })
  icon: string;

  @Column({ type: 'text', array: true, default: [] })
  comeFrom: string[];

  @Column({ type: 'text', nullable: true })
  description: string | null;
}

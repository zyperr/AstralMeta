import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Enemigo que suelta materiales. El id es el MonsterTemplateID de MonsterConfig.json. */
@Entity('enemies')
export class Enemy {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  // Sin icono fiable en las fuentes: queda siempre null por ahora.
  @Column({ type: 'text', nullable: true })
  icon: string | null;
}

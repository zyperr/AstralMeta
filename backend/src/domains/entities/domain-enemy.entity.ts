import { Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { Domain } from './domain.entity.js';
import { Enemy } from './enemy.entity.js';

/** Enemigo que aparece en un dominio (ShowMonsterList de MappingInfo.json). */
@Entity('domain_enemies')
export class DomainEnemy {
  @PrimaryColumn({ type: 'int' })
  domain_id: number;

  @PrimaryColumn({ type: 'int' })
  enemy_id: number;

  @ManyToOne(() => Domain, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'domain_id' })
  domain: Relation<Domain>;

  @ManyToOne(() => Enemy, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'enemy_id' })
  enemy: Relation<Enemy>;
}

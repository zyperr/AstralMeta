import { Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { Domain } from './domain.entity.js';

/**
 * Ubicación de un dominio (mundo y zona), sacada de la wiki de Fandom. Un dominio puede tener
 * varias. Los textos se guardan en español cuando WorldDataConfig/MazePlane lo permiten.
 */
@Entity('domain_locations')
export class DomainLocation {
  @PrimaryColumn({ type: 'int' })
  domain_id: number;

  @PrimaryColumn({ type: 'varchar', length: 150 })
  world: string;

  @PrimaryColumn({ type: 'varchar', length: 200 })
  area: string;

  @ManyToOne(() => Domain, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'domain_id' })
  domain: Relation<Domain>;
}

import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { Domain } from './domain.entity.js';

/**
 * Dificultad de un dominio (I, II, III...): nivel de Equilibrio requerido, nivel de los
 * enemigos y costo de energía. Sale de CocoonConfig.json / FarmElementConfig.json y StageConfig.json.
 */
@Entity('domain_stages')
export class DomainStage {
  @PrimaryColumn({ type: 'int' })
  domain_id: number;

  // Posición (1..N) de la dificultad dentro del dominio, de menor a mayor nivel de Equilibrio.
  @PrimaryColumn({ type: 'int' })
  difficulty: number;

  @ManyToOne(() => Domain, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'domain_id' })
  domain: Relation<Domain>;

  // Nivel de Equilibrio requerido (WorldLevel).
  @Column({ type: 'int' })
  world_level: number;

  // Nivel de los enemigos; null si el stage no figura en StageConfig.json.
  @Column({ type: 'int', nullable: true })
  enemy_level: number | null;

  // Costo de energía; null si no hay fila de configuración para ese nivel.
  @Column({ type: 'int', nullable: true })
  stamina_cost: number | null;
}

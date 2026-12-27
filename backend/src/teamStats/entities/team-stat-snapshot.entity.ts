import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Última recolección importada de MocDataProcessed (US-14). Siempre hay a lo sumo una fila,
 * con `id` = 1: el sync reemplaza todo en una transacción.
 */
@Entity('team_stat_snapshots')
export class TeamStatSnapshot {
  @PrimaryColumn({ type: 'int' })
  id: number;

  // Carpeta de la fuente, p. ej. "4.7.1"
  @Column({ type: 'varchar', length: 20 })
  version: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  phase_name: string | null;

  @Column({ type: 'date', nullable: true })
  phase_start: string | null;

  @Column({ type: 'date', nullable: true })
  phase_end: string | null;

  @Column({ type: 'date' })
  collected_at: string;

  @Column({ type: 'int' })
  players: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  imported_at: Date;
}

import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Dominio de obtención de materiales (cálices, ecos de guerra, sombras estancadas, cavernas), según MappingInfo.json de Dimbreath.
 * Los mundos del Universo Simulado también son dominios y salen de RogueAreaConfig.json.
 */
@Entity('domains')
export class Domain {
  // ID de MappingInfo.json
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'varchar', length: 200 })
  name: string;

  // CALYX_GOLDEN | CALYX_CRIMSON | ECHO_OF_WAR | STAGNANT_SHADOW | CAVERN | SIMULATED_UNIVERSE (ver domain-parsers.ts)
  @Column({ type: 'varchar', length: 50 })
  type: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  // Deprecada: queda siempre null. Las ubicaciones van en la tabla domain_locations.
  @Column({ type: 'varchar', length: 200, nullable: true })
  location: string | null;

  // Imagen del dominio (hoy solo los mundos del Universo Simulado): URL de Cloudinary o de la wiki; null = sin imagen.
  @Column({ type: 'text', nullable: true })
  icon: string | null;
}

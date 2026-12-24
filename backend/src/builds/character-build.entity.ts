import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { MAX_PATCH_LENGTH } from '../common/patch.js';
import { Character } from '../entities/character.entity.js';
import { BUILD_KINDS, BUILD_PRIORITIES } from './builds.constants.js';
import type { BuildKind, BuildPriority } from './builds.constants.js';

/** Recomendación curada de un cono de luz o un set de reliquias para un personaje. */
@Entity('character_builds')
@Unique(['character_id', 'kind', 'item_id'])
export class CharacterBuild {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  character_id: number;

  @ManyToOne(() => Character, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'character_id' })
  character: Relation<Character>;

  @Column({ type: 'enum', enum: BUILD_KINDS })
  kind: BuildKind;

  // Id del cono o del set según `kind`. Sin FK porque es polimórfico: lo valida el servicio.
  @Column({ type: 'int' })
  item_id: number;

  @Column({ type: 'enum', enum: BUILD_PRIORITIES })
  priority: BuildPriority;

  // Orden dentro de la prioridad (menor = primero).
  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'text', nullable: true })
  note: string | null;

  // Parche de la build. Va por fila, como en `character_tiers`: el PUT reemplaza todas las
  // filas del personaje y todas llevan el mismo valor.
  @Column({ type: 'varchar', length: MAX_PATCH_LENGTH, nullable: true })
  patch: string | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

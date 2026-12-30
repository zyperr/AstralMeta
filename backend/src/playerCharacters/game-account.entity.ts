import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { User } from '../users/user.entity.js';

/** UID del juego vinculado y verificado de una cuenta (US-16). Uno por cuenta. */
@Entity('game_accounts')
@Unique('game_accounts_user_unique', ['user_id'])
@Unique('game_accounts_uid_unique', ['uid'])
@Check('game_accounts_uid_format', `uid ~ '^[1-9][0-9]{8}$'`)
export class GameAccount {
  // Mismo criterio que User.id (ver el comentario en user.entity.ts).
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'gen_random_uuid()',
    generated: 'increment',
    primaryKeyConstraintName: 'game_accounts_pkey',
  })
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'game_accounts_user_fk',
  })
  user?: Relation<User>;

  // 9 dígitos, sin ceros a la izquierda.
  @Column({ type: 'text' })
  uid: string;

  @Column({ type: 'text' })
  nickname: string;

  @Column({ type: 'int' })
  level: number;

  @Column({ type: 'timestamptz' })
  verified_at: Date;

  // NULL hasta la primera sincronización.
  @Column({ type: 'timestamptz', nullable: true })
  synced_at: Date | null;

  // No se consulta a Enka antes de esta fecha (ttl de Enka y mínimo propio).
  @Column({ type: 'timestamptz', nullable: true })
  next_sync_at: Date | null;
}

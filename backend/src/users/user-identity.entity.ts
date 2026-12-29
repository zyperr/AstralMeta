import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { User } from './user.entity.js';
import type { OAuthProvider } from './user.constants.js';

/** Cuenta de Google o Discord vinculada a un usuario. */
@Entity('user_identities')
@Unique('user_identities_provider_user_unique', [
  'provider',
  'provider_user_id',
])
@Unique('user_identities_user_provider_unique', ['user_id', 'provider'])
@Check('user_identities_provider_check', `provider IN ('google', 'discord')`)
@Check(
  'user_identities_email_normalized',
  `email <> '' AND email = lower(btrim(email))`,
)
export class UserIdentity {
  // Mismo criterio que User.id (ver el comentario en user.entity.ts).
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'gen_random_uuid()',
    generated: 'increment',
    primaryKeyConstraintName: 'user_identities_pkey',
  })
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'user_identities_user_fk',
  })
  user?: User;

  @Column({ type: 'text' })
  provider: OAuthProvider;

  // `sub` de Google o `id` de Discord. Nunca se identifica por el email.
  @Column({ type: 'text' })
  provider_user_id: string;

  // Email verificado que informó el proveedor, normalizado.
  @Column({ type: 'text' })
  email: string;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}

import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { UserRole } from './user.constants.js';

/** Usuario normal o administrador. */
@Entity('users')
@Unique('users_email_unique', ['email'])
@Check('users_email_normalized', `email <> '' AND email = lower(btrim(email))`)
@Check('users_role_check', `role IN ('user', 'admin')`)
@Check('users_token_version_check', 'token_version >= 1')
export class User {
  // Lo genera PostgreSQL. TypeORM da por generada toda columna uuid con este
  // default, pero con la estrategia 'uuid' (o @PrimaryGeneratedColumn) instalaría
  // uuid-ossp al conectar. 'increment' la marca como generada sin ese efecto y
  // conserva el tipo uuid (no crea ninguna secuencia).
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'gen_random_uuid()',
    generated: 'increment',
    primaryKeyConstraintName: 'users_pkey',
  })
  id: string;

  // Siempre pasado por normalizeEmail.
  @Column({ type: 'text' })
  email: string;

  // Excluido de las consultas salvo que se pida de forma explícita.
  @Column({ type: 'text', select: false })
  password_hash: string;

  @Column({ type: 'text', default: 'user' })
  role: UserRole;

  @Column({ type: 'boolean', default: true })
  is_active: boolean;

  // Al incrementarse anula todos los tokens del usuario.
  @Column({ type: 'int', default: 1 })
  token_version: number;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  password_changed_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  last_login_at: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  // Lo mantiene el trigger trg_users_updated_at.
  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}

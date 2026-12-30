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
import type { EmailCodePurpose } from './user.constants.js';

/**
 * Código de un solo uso enviado por email. Hay como mucho uno activo por
 * usuario y propósito; al usarse o vencer se borra.
 */
@Entity('email_codes')
@Unique('email_codes_user_purpose_unique', ['user_id', 'purpose'])
@Check(
  'email_codes_purpose_check',
  `purpose IN ('verify_email', 'reset_password')`,
)
@Check('email_codes_attempts_check', 'attempts BETWEEN 0 AND 5')
export class EmailCode {
  // Mismo criterio que User.id (ver el comentario en user.entity.ts).
  @PrimaryColumn({
    type: 'uuid',
    default: () => 'gen_random_uuid()',
    generated: 'increment',
    primaryKeyConstraintName: 'email_codes_pkey',
  })
  id: string;

  @Column({ type: 'uuid' })
  user_id: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'email_codes_user_fk',
  })
  user?: User;

  @Column({ type: 'text' })
  purpose: EmailCodePurpose;

  // Nunca se guarda el código en claro.
  @Column({ type: 'text' })
  code_hash: string;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'timestamptz' })
  expires_at: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}

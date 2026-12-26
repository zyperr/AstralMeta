import 'reflect-metadata';
import { HttpException, NotFoundException } from '@nestjs/common';
import dataSource from '../../database/data-source.js';
import { PasswordService } from '../password.service.js';
import { User } from '../user.entity.js';
import { UsersService } from '../users.service.js';
import { errorCode } from '../utils/error-code.js';
import { parseAdminUserArgs, UsageError } from './parse-args.js';
import type { AdminUserCommand } from './parse-args.js';
import {
  assertInteractive,
  CancelledError,
  PromptError,
  promptNewPassword,
} from './prompt-password.js';

const HELP = `Uso: pnpm admin:usuario <subcomando> --email <email> [--rol user|admin]

Subcomandos:
  crear       Crea un usuario (--rol es opcional; por defecto, user)
  clave       Cambia la contraseña y cierra sus sesiones
  rol         Cambia el rol (--rol es obligatorio) y cierra sus sesiones
  activar     Reactiva una cuenta
  desactivar  Desactiva una cuenta y cierra sus sesiones

La contraseña se pide de forma interactiva y no se muestra.`;

async function run(
  command: Exclude<AdminUserCommand, { action: 'help' }>,
  users: UsersService,
): Promise<string> {
  if (command.action === 'crear') {
    const created = await users.create({
      email: command.email,
      password: await promptNewPassword(),
      role: command.role,
    });
    return `Usuario creado: ${created.email} (rol ${created.role}, id ${created.id}).`;
  }

  const user = await users.findByEmail(command.email);
  if (!user) {
    throw new NotFoundException('No se encontró ningún usuario con ese email');
  }

  switch (command.action) {
    case 'clave':
      await users.changePassword(user.id, await promptNewPassword());
      return `Contraseña actualizada para ${user.email}.`;
    case 'rol':
      await users.changeRole(user.id, command.role);
      return `Rol de ${user.email}: ${command.role}.`;
    case 'activar':
      await users.activate(user.id);
      return `Cuenta activada: ${user.email}.`;
    case 'desactivar':
      await users.deactivate(user.id);
      return `Cuenta desactivada: ${user.email}.`;
  }
}

async function main(): Promise<void> {
  const command = parseAdminUserArgs(process.argv.slice(2));
  if (command.action === 'help') {
    console.log(HELP);
    return;
  }
  if (command.action === 'crear' || command.action === 'clave') {
    assertInteractive();
  }

  await dataSource.initialize();
  try {
    const users = new UsersService(
      dataSource.getRepository(User),
      new PasswordService(),
    );
    console.log(await run(command, users));
  } finally {
    await dataSource.destroy();
  }
}

/** Solo texto: el objeto de error puede llevar el hash en la consulta. */
function describeError(error: unknown): string {
  if (error instanceof UsageError) {
    return `${error.message} Usa --help para ver la sintaxis.`;
  }
  if (error instanceof PromptError || error instanceof HttpException) {
    return error.message;
  }
  const code = errorCode(error);
  if (code === '42P01') {
    return 'La tabla de usuarios no existe. Ejecuta las migraciones: pnpm --filter backend migration:run';
  }
  return `No se pudo completar la operación${code ? ` (código ${code})` : ''}. Comprueba que la base de datos esté disponible.`;
}

main().catch((error: unknown) => {
  if (error instanceof CancelledError) {
    console.error('Operación cancelada.');
    process.exitCode = 130;
    return;
  }
  console.error(describeError(error));
  process.exitCode = 1;
});

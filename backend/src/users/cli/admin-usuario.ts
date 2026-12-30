import 'reflect-metadata';
import { HttpException } from '@nestjs/common';
import dataSource from '../../database/data-source.js';
import { PasswordService } from '../password.service.js';
import { User } from '../user.entity.js';
import { UsersService } from '../users.service.js';
import { errorCode } from '../utils/error-code.js';
import { AYUDA, ejecutarComando } from './comandos.js';
import { parseAdminUserArgs, UsageError } from './parse-args.js';
import {
  assertInteractive,
  CancelledError,
  PromptError,
  promptNewPassword,
} from './prompt-password.js';

async function main(): Promise<void> {
  const command = parseAdminUserArgs(process.argv.slice(2));
  if (command.action === 'help') {
    console.log(AYUDA);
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
    console.log(await ejecutarComando(command, users, promptNewPassword));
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

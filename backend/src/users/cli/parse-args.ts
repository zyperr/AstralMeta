import { parseArgs } from 'node:util';
import { USER_ROLES, type UserRole } from '../user.constants.js';

export type AdminUserCommand =
  | { action: 'help' }
  | { action: 'crear' | 'rol'; email: string; role: UserRole }
  | { action: 'clave' | 'activar' | 'desactivar'; email: string };

/** Error de sintaxis. Su mensaje nunca repite lo recibido: podría ser una contraseña. */
export class UsageError extends Error {}

const ACTIONS = ['crear', 'clave', 'rol', 'activar', 'desactivar'] as const;
const PASSWORD_OPTION = /^--?(password|clave|contraseña|contrasena)(=|$)/i;

const isAction = (value: string): value is (typeof ACTIONS)[number] =>
  (ACTIONS as readonly string[]).includes(value);

const isRole = (value: string): value is UserRole =>
  (USER_ROLES as readonly string[]).includes(value);

function parse(argv: string[]) {
  try {
    return parseArgs({
      args: argv,
      options: {
        email: { type: 'string' },
        rol: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
      allowPositionals: true,
      strict: true,
    });
  } catch {
    // El mensaje de parseArgs repite lo recibido, así que no se propaga.
    throw new UsageError('Opciones no válidas.');
  }
}

export function parseAdminUserArgs(argv: string[]): AdminUserCommand {
  if (argv.length === 0) return { action: 'help' };
  if (argv.some((arg) => PASSWORD_OPTION.test(arg))) {
    throw new UsageError(
      'La contraseña no se pasa como opción: se pide de forma interactiva.',
    );
  }

  const { values, positionals } = parse(argv);
  if (values.help) return { action: 'help' };

  const [action = '', ...rest] = positionals;
  if (!isAction(action)) {
    throw new UsageError('Subcomando desconocido o ausente.');
  }
  if (rest.length > 0) {
    throw new UsageError('Sobran argumentos después del subcomando.');
  }

  const { email, rol } = values;
  if (!email) {
    throw new UsageError(`Falta --email en "${action}".`);
  }

  if (action === 'crear' || action === 'rol') {
    const role = rol ?? (action === 'crear' ? 'user' : undefined);
    if (role === undefined) {
      throw new UsageError('Falta --rol en "rol".');
    }
    if (!isRole(role)) {
      throw new UsageError(`--rol admite: ${USER_ROLES.join(', ')}.`);
    }
    return { action, email, role };
  }

  if (rol !== undefined) {
    throw new UsageError(`--rol no se admite en "${action}".`);
  }
  return { action, email };
}

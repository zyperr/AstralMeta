import { parseArgs } from 'node:util';
import { USER_ROLES, type UserRole } from '../user.constants.js';
import {
  motivoUsernameInvalido,
  normalizarUsername,
} from '../utils/username.js';

export type AdminUserCommand =
  | { action: 'help' }
  | { action: 'crear'; email: string; role: UserRole; username?: string }
  | { action: 'rol'; email: string; role: UserRole }
  | { action: 'usuario'; email: string; username: string }
  | { action: 'clave' | 'activar' | 'desactivar'; email: string };

/** Error de sintaxis. Su mensaje nunca repite lo recibido: podría ser una contraseña. */
export class UsageError extends Error {}

const ACTIONS = [
  'crear',
  'usuario',
  'clave',
  'rol',
  'activar',
  'desactivar',
] as const;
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
        usuario: { type: 'string' },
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

/** Nombre normalizado según R8 y R9; el error no repite lo recibido. */
function validarUsername(valor: string): string {
  const username = normalizarUsername(valor);
  const motivo = motivoUsernameInvalido(username);
  if (motivo) throw new UsageError(`${motivo}.`);
  return username;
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

  const { email, rol, usuario } = values;
  if (!email) {
    throw new UsageError(`Falta --email en "${action}".`);
  }
  if (usuario !== undefined && action !== 'crear' && action !== 'usuario') {
    throw new UsageError(`--usuario no se admite en "${action}".`);
  }

  if (action === 'usuario') {
    if (rol !== undefined) {
      throw new UsageError('--rol no se admite en "usuario".');
    }
    if (usuario === undefined) {
      throw new UsageError('Falta --usuario en "usuario".');
    }
    return { action, email, username: validarUsername(usuario) };
  }

  if (action === 'crear' || action === 'rol') {
    const role = rol ?? (action === 'crear' ? 'user' : undefined);
    if (role === undefined) {
      throw new UsageError('Falta --rol en "rol".');
    }
    if (!isRole(role)) {
      throw new UsageError(`--rol admite: ${USER_ROLES.join(', ')}.`);
    }
    if (action === 'rol') return { action, email, role };
    // Un admin puede no tener nombre (R39); una cuenta user lo necesita.
    if (usuario === undefined) {
      if (role === 'user') {
        throw new UsageError(
          'Falta --usuario en "crear": una cuenta de rol user necesita nombre de usuario.',
        );
      }
      return { action, email, role };
    }
    return { action, email, role, username: validarUsername(usuario) };
  }

  if (rol !== undefined) {
    throw new UsageError(`--rol no se admite en "${action}".`);
  }
  return { action, email };
}

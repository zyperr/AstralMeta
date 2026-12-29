import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { UsersService } from '../users.service.js';
import type { AdminUserCommand } from './parse-args.js';

export const AYUDA = `Uso: pnpm admin:usuario <subcomando> --email <email> [--rol user|admin] [--usuario <nombre>]

Subcomandos:
  crear       Crea un usuario (--rol es opcional; por defecto, user). --usuario es obligatorio con el rol user y opcional con admin
  usuario     Asigna o cambia el nombre de usuario (--usuario es obligatorio; 3 a 20 caracteres: a-z, 0-9, _ y -)
  clave       Cambia la contraseña y cierra sus sesiones
  rol         Cambia el rol (--rol es obligatorio) y cierra sus sesiones. Para pasar a user, la cuenta necesita nombre de usuario
  activar     Reactiva una cuenta
  desactivar  Desactiva una cuenta y cierra sus sesiones

La contraseña se pide de forma interactiva y no se muestra.`;

type Usuarios = Pick<
  UsersService,
  | 'create'
  | 'findByEmail'
  | 'changePassword'
  | 'changeRole'
  | 'activate'
  | 'deactivate'
  | 'asignarUsername'
>;

/** Ejecuta un subcomando y devuelve el texto para mostrar. */
export async function ejecutarComando(
  command: Exclude<AdminUserCommand, { action: 'help' }>,
  users: Usuarios,
  pedirClave: () => Promise<string>,
): Promise<string> {
  if (command.action === 'crear') {
    const created = await users.create({
      email: command.email,
      password: await pedirClave(),
      role: command.role,
      username: command.username,
    });
    const nombre = command.username
      ? `usuario ${command.username}`
      : 'sin nombre de usuario';
    return `Usuario creado: ${created.email} (rol ${created.role}, ${nombre}, id ${created.id}).`;
  }

  const user = await users.findByEmail(command.email);
  if (!user) {
    throw new NotFoundException('No se encontró ningún usuario con ese email');
  }

  switch (command.action) {
    case 'usuario':
      await users.asignarUsername(user.id, command.username);
      return `Nombre de usuario de ${user.email}: ${command.username}.`;
    case 'clave':
      await users.changePassword(user.id, await pedirClave());
      return `Contraseña actualizada para ${user.email}.`;
    case 'rol':
      // La base lo rechazaría con un error genérico: se avisa antes de escribir.
      if (command.role === 'user' && !user.username) {
        throw new BadRequestException(
          `La cuenta no tiene nombre de usuario y el rol user lo exige. Asignale uno antes: pnpm admin:usuario usuario --email ${user.email} --usuario <nombre>`,
        );
      }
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

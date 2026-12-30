/**
 * Dobles en memoria para los tests de la cuenta. El sufijo `-spec.ts` lo deja
 * fuera del build y fuera de los archivos de tests de Vitest.
 */
import { ConflictException } from '@nestjs/common';
import { UsuariosOAuthEnMemoria } from '../oauth/oauth.fake-spec.js';
import { fallo } from '../registro/en-memoria.fake-spec.js';
import type { OAuthProvider } from '../users/user.constants.js';
import { USERNAME_EN_USO } from '../users/users.service.js';

/** Como `UsersService`, con las operaciones de la cuenta (T6). */
export class UsuariosCuentaEnMemoria extends UsuariosOAuthEnMemoria {
  async findCuenta(id: string) {
    if (this.caido) return fallo();
    const usuario = this.usuarios.find((u) => u.id === id);
    if (!usuario) return null;
    return {
      ...usuario,
      username_changed_at: usuario.username_changed_at ?? null,
      deletion_scheduled_at: usuario.deletion_scheduled_at ?? null,
      metodos: this.identidades
        .filter((i) => i.user_id === id)
        .map((i) => i.provider)
        .sort(),
    };
  }

  /** Como el UPDATE condicional: solo si pasaron los 30 días. */
  async cambiarUsername(id: string, username: string, limite: Date) {
    if (this.caido) return fallo();
    const usuario = this.usuarios.find(
      (u) =>
        u.id === id &&
        (!u.username_changed_at ||
          u.username_changed_at.getTime() <= limite.getTime()),
    );
    if (!usuario) return false;
    if (this.usuarios.some((u) => u.id !== id && u.username === username)) {
      throw new ConflictException(USERNAME_EN_USO);
    }
    usuario.username = username;
    usuario.username_changed_at = new Date();
    return true;
  }

  async asignarUsername(id: string, username: string) {
    if (this.caido) return fallo();
    if (this.usuarios.some((u) => u.id !== id && u.username === username)) {
      throw new ConflictException(USERNAME_EN_USO);
    }
    this.usuarios.find((u) => u.id === id)!.username = username;
  }

  /** Como la transacción real: decide con la fila bloqueada. */
  async quitarMetodo(id: string, metodo: OAuthProvider | 'password') {
    if (this.caido) return fallo();
    const usuario = this.usuarios.find((u) => u.id === id);
    if (!usuario) return 'inexistente';
    const propias = this.identidades.filter((i) => i.user_id === id);
    const tiene =
      metodo === 'password'
        ? usuario.password_hash !== null
        : propias.some((i) => i.provider === metodo);
    if (!tiene) return 'inexistente';
    if (metodo === 'password' && usuario.role === 'admin') return 'admin';
    if (propias.length + (usuario.password_hash ? 1 : 0) <= 1) return 'ultimo';
    if (metodo === 'password') usuario.password_hash = null;
    else {
      this.identidades = this.identidades.filter(
        (i) => !(i.user_id === id && i.provider === metodo),
      );
    }
    return 'quitado';
  }

  async programarBorrado(id: string) {
    if (this.caido) return fallo();
    const usuario = this.usuarios.find(
      (u) => u.id === id && u.role === 'user' && !u.deletion_scheduled_at,
    );
    if (!usuario) return null;
    usuario.deletion_scheduled_at = new Date();
    usuario.token_version += 1;
    return usuario.deletion_scheduled_at;
  }

  async cancelarBorrado(id: string) {
    if (this.caido) return fallo();
    const usuario = this.usuarios.find(
      (u) => u.id === id && !!u.deletion_scheduled_at,
    );
    if (!usuario) return false;
    usuario.deletion_scheduled_at = null;
    return true;
  }
}

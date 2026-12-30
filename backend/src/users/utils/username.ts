const LARGO_MINIMO = 3;
const LARGO_MAXIMO = 20;
const CARACTERES = /^[a-z0-9_-]+$/;

/**
 * Nombres que no puede elegir nadie (R9): rutas de la web, el sitio y roles.
 * Se comparan con el nombre ya normalizado.
 */
const RESERVADOS = new Set([
  'admin',
  'administrador',
  'api',
  'auth',
  'perfil',
  'cuenta',
  'ingresar',
  'registro',
  'recuperar',
  'astralmeta',
  'soporte',
  'moderador',
  'sistema',
  'root',
]);

/** Única forma de normalizar un nombre de usuario: recorte y minúsculas (R8). */
export function normalizarUsername(username: string): string {
  return username.trim().toLowerCase();
}

/**
 * `null` si el nombre (ya normalizado) cumple R8 y R9; si no, el motivo para
 * mostrar al usuario.
 */
export function motivoUsernameInvalido(username: string): string | null {
  if (username.length < LARGO_MINIMO || username.length > LARGO_MAXIMO) {
    return `El nombre de usuario debe tener entre ${LARGO_MINIMO} y ${LARGO_MAXIMO} caracteres`;
  }
  if (!CARACTERES.test(username)) {
    return 'El nombre de usuario solo admite letras, números, _ y -';
  }
  if (RESERVADOS.has(username)) {
    return 'Ese nombre de usuario está reservado';
  }
  return null;
}

/** Única forma de normalizar un email: la usan el alta, las búsquedas y el login. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

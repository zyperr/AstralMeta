/** Par de género del juego: `{F#ra}{M#r}` o `{M#r}{F#ra}`, sin nada en el medio. */
const GENDER_PAIR = /\{F#[^{}]*\}\{M#([^{}]*)\}|\{M#([^{}]*)\}\{F#[^{}]*\}/g;

/**
 * Deja la forma masculina de los pares `{F#…}{M#…}`, la misma que la web usa por defecto. Es para
 * nombres del catálogo que no dependen del género del Trazacaminos; el resto de los textos se
 * guarda crudo y lo resuelve la web.
 */
export function resolveGender(text: string): string {
  return text.replace(
    GENDER_PAIR,
    (_pair, last?: string, first?: string) => last ?? first ?? '',
  );
}

/** Días de gracia entre que se pide borrar la cuenta y el borrado definitivo (R30). */
export const DIAS_GRACIA_BORRADO = 14;

const DIA_MS = 24 * 60 * 60 * 1000;

export const sumarDias = (fecha: Date, dias: number): Date =>
  new Date(fecha.getTime() + dias * DIA_MS);

/** Fecha del borrado definitivo en ISO, o `null` si no hay uno programado. */
export function borradoProgramadoPara(
  programado: Date | null | undefined,
): string | null {
  return programado
    ? sumarDias(programado, DIAS_GRACIA_BORRADO).toISOString()
    : null;
}

/** `dd/mm/aaaa` en UTC, como en los emails. */
export const fechaCorta = (fecha: Date): string =>
  fecha.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });

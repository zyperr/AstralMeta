/** Parámetros de búsqueda tal como los entrega Next.js a una página. */
export type SearchParams = Record<string, string | string[] | undefined>;

/** Lee un parámetro que puede venir repetido: se queda con el primer valor. */
export const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

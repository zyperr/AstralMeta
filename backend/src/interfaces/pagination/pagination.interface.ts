export interface PaginatedResult<T> {
  data: T[]; // El arreglo de elementos (Personajes, Ítems, Reliquias)
  meta: {
    total: number;       // Total de elementos en la BD
    page: number;        // Página actual
    last_page: number;   // Última página disponible
  };
}
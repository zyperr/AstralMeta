import { useEffect } from "react";

/**
 * Refleja los filtros en la URL (sin recargar ni agregar entradas al historial),
 * para poder compartir o volver a una búsqueda. `toSearch` devuelve "" o "?a=b".
 */
export function useSyncFiltersToUrl<F>(filters: F, toSearch: (filters: F) => string) {
  useEffect(() => {
    const search = toSearch(filters);
    if (search !== window.location.search) {
      window.history.replaceState(null, "", `${window.location.pathname}${search}`);
    }
  }, [filters, toSearch]);
}

"use client";

import { AuthCard } from "./AuthCard";
import { PRIMARY_BUTTON } from "../utils/auth.utils";

/** error.tsx de las páginas de cuenta: la API no respondió. */
export function AuthRouteError({ retry }: { retry: () => void }) {
  return (
    <AuthCard title="Servicio no disponible">
      <p className="text-soft">
        No pudimos comunicarnos con el servidor. Tu sesión no cambió: probá de nuevo en unos minutos.
      </p>
      <button type="button" onClick={() => retry()} className={PRIMARY_BUTTON}>
        Reintentar
      </button>
    </AuthCard>
  );
}

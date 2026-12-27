"use client";

import { AuthCard } from "../../features/auth/components/AuthCard";
import { PRIMARY_BUTTON } from "../../features/auth/utils/auth.utils";

// retry (y no reset) vuelve a pedir los datos al servidor antes de renderizar.
export default function PanelError({ retry }: { error: Error; retry: () => void }) {
  return (
    <AuthCard title="Servicio no disponible">
      <p className="text-soft">
        No se pudieron cargar los datos del panel. No cerramos tu sesión: inténtalo de nuevo en unos
        minutos.
      </p>
      <button type="button" onClick={() => retry()} className={PRIMARY_BUTTON}>
        Reintentar
      </button>
    </AuthCard>
  );
}

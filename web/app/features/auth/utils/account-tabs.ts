export type AccountTab = "perfil" | "seguridad" | "juego";

export const ACCOUNT_TABS: { id: AccountTab; label: string }[] = [
  { id: "perfil", label: "Perfil" },
  { id: "seguridad", label: "Seguridad" },
  { id: "juego", label: "Juego" },
];

/** Pestaña inicial: la de `?pestana=juego`, o "seguridad" al volver de un proveedor, o "perfil". */
export function initialAccountTab(params: { pestana?: string | null; fromProvider: boolean }): AccountTab {
  if (params.pestana === "juego") return "juego";
  return params.fromProvider ? "seguridad" : "perfil";
}

/** Pestaña a la que lleva una tecla de flechas (el foco da la vuelta); null si no es una tecla de navegación. */
export function nextTabIndex(key: string, index: number, length: number): number | null {
  switch (key) {
    case "ArrowRight":
      return (index + 1) % length;
    case "ArrowLeft":
      return (index - 1 + length) % length;
    case "Home":
      return 0;
    case "End":
      return length - 1;
    default:
      return null;
  }
}

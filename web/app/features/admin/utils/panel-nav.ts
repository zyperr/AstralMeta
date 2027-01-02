import { ADMIN_ROUTES } from "./admin-routes";

export interface PanelNavItem {
  href: string;
  label: string;
  active: boolean;
  /** `false` evita precargar la pantalla pesada del editor de la tier list. */
  prefetch: false | undefined;
}

/** Enlaces de la barra del panel; "Contenido" incluye los editores de cada personaje. */
export function panelNavItems(pathname: string): PanelNavItem[] {
  return [
    {
      href: ADMIN_ROUTES.home,
      label: "Contenido",
      active: pathname === ADMIN_ROUTES.home || pathname.startsWith("/admin/personajes/"),
      prefetch: undefined,
    },
    {
      href: ADMIN_ROUTES.tierList(),
      label: "Tier list",
      active: pathname === ADMIN_ROUTES.tierList(),
      prefetch: false,
    },
  ];
}

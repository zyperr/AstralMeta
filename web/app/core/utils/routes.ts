export const ROUTES = {
  home: "/",
  characters: "/characters",
  character: (id: number | string) => `/characters/${id}`,
  lightCones: "/light-cones",
  /** Lista de conos filtrada por nombre y con el cono abierto. */
  lightCone: (id: number, name: string) =>
    `/light-cones?${new URLSearchParams({ q: name, cono: String(id) })}`,
  materials: "/materials",
  material: (id: number | string) => `/materials/${id}`,
} as const;

export interface SiteSection {
  href: string;
  label: string;
  description: string;
}

/** Secciones principales: de aquí salen el menú del header y las tarjetas del inicio. */
export const SITE_SECTIONS: readonly SiteSection[] = [
  {
    href: ROUTES.characters,
    label: "Personajes",
    description: "Explora el directorio y filtra por elemento, vía y rareza.",
  },
  {
    href: ROUTES.lightCones,
    label: "Conos de luz",
    description: "Compara el efecto pasivo por superposición y las estadísticas base.",
  },
  {
    href: ROUTES.materials,
    label: "Materiales",
    description: "Busca materiales de progresión y consulta en qué dominios y enemigos conseguirlos.",
  },
];

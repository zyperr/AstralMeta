export const ROUTES = {
  home: "/",
  characters: "/characters",
  character: (id: number | string) => `/characters/${id}`,
  tierList: "/tier-list",
  lightCones: "/light-cones",
  /** Lista de conos filtrada por nombre y con el cono abierto. */
  lightCone: (id: number, name: string) =>
    `/light-cones?${new URLSearchParams({ q: name, cono: String(id) })}`,
  materials: "/materials",
  material: (id: number | string) => `/materials/${id}`,
  calculator: "/calculator",
  ingresar: "/ingresar",
  registro: "/registro",
  registroUsuario: "/registro/usuario",
  recuperar: "/recuperar",
  cuenta: "/cuenta",
  /** Pestaña "Juego" de /cuenta: vincular el UID. */
  cuentaJuego: "/cuenta?pestana=juego",
  misPersonajes: "/mis-personajes",
  misPersonaje: (id: number | string) => `/mis-personajes/${id}`,
  /** Elegir un personaje para agregarlo (o editar el que ya se tiene). */
  misPersonajesAgregar: "/mis-personajes/agregar",
  misPersonajeEditar: (id: number | string) => `/mis-personajes/${id}/editar`,
  admin: "/admin",
} as const;

/** Flujos de cuenta a pantalla completa: en móvil esconden la navegación y llevan su propia barra de acción. */
const AUTH_FLOW_PATHS = [ROUTES.ingresar, ROUTES.registro, ROUTES.recuperar] as const;

export function isAuthFlowPath(pathname: string | null): boolean {
  if (!pathname) return false;
  return AUTH_FLOW_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Pantallas con su propia barra de acción fija abajo en móvil (el selector de "Agregar" y el editor, que
 * guarda): dos barras apiladas taparían el contenido, así que esconden la navegación inferior.
 */
const OWN_ACTION_BAR = /^\/mis-personajes\/(?:agregar|\d+\/editar)\/?$/;

export function hasOwnActionBar(pathname: string | null): boolean {
  return pathname !== null && OWN_ACTION_BAR.test(pathname);
}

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
    href: ROUTES.tierList,
    label: "Tier list",
    description:
      "Compara a los personajes por modo: Recuerdo turbulento, Pura ficción y Espejismo apocalíptico.",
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
  {
    href: ROUTES.calculator,
    label: "Calculadora",
    description: "Calcula los materiales de un equipo de hasta 4 personajes y expórtalos por dominio.",
  },
];

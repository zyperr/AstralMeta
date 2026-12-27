export const ADMIN_ROUTES = {
  home: "/admin",
  tierList: (mode?: string) => (mode ? `/admin/tier-list?modo=${mode}` : "/admin/tier-list"),
  character: (id: number, section: "build" | "resumen") =>
    `/admin/personajes/${id}?seccion=${section}`,
} as const;

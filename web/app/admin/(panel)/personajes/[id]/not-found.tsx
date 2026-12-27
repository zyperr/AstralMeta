import { PANEL_BUTTON } from "../../../../features/admin/components/panel-ui";
import { PanelLink } from "../../../../features/admin/components/UnsavedChanges";
import { ADMIN_ROUTES } from "../../../../features/admin/utils/admin-routes";

// No usa NotFoundCard: ocupa toda la pantalla y su enlace no llega a 44 px.
export default function CharacterNotFound() {
  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pt-7 pb-12 text-center">
      <h1 className="font-display text-[clamp(1.75rem,4vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-balance">
        Personaje no encontrado
      </h1>
      <p className="mt-3 mb-6 text-mute">Puede que el enlace sea incorrecto.</p>
      <PanelLink href={ADMIN_ROUTES.home} className={PANEL_BUTTON}>
        Volver a Contenido
      </PanelLink>
    </main>
  );
}

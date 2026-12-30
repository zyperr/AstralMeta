import { NotFoundCard } from "../../core/components/NotFoundCard";
import { ROUTES } from "../../core/utils/routes";

export default function CharacterNotFound() {
  return (
    <NotFoundCard
      title="Personaje no encontrado"
      description="No tenés un personaje guardado con ese identificador. Puede que el enlace esté mal escrito o que lo hayas quitado."
      href={ROUTES.misPersonajes}
      linkLabel="Ver Mis personajes"
    />
  );
}

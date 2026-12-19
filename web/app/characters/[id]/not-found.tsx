import { NotFoundCard } from "../../core/components/NotFoundCard";
import { ROUTES } from "../../core/utils/routes";

export default function CharacterNotFound() {
  return (
    <NotFoundCard
      title="Personaje no encontrado"
      description="No existe un personaje con ese identificador. Puede que el enlace esté mal escrito."
      href={ROUTES.characters}
      linkLabel="Ver el directorio"
    />
  );
}

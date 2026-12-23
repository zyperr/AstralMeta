import { NotFoundCard } from "../../core/components/NotFoundCard";
import { ROUTES } from "../../core/utils/routes";

export default function MaterialNotFound() {
  return (
    <NotFoundCard
      title="Material no encontrado"
      description="No existe un material de progresión con ese identificador. Puede que el enlace esté mal escrito."
      href={ROUTES.materials}
      linkLabel="Ver los materiales"
    />
  );
}

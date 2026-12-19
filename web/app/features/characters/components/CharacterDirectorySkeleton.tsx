import { CatalogSkeleton, PortraitCardSkeleton } from "../../../core/components/CatalogSkeleton";

/** Anchos fijos de los chips (render determinista). */
const RARITY_CHIPS = ["w-16", "w-14", "w-14"];
const ELEMENT_CHIPS = ["w-16", "w-24", "w-28", "w-24", "w-28", "w-24", "w-20", "w-28"];

/** Esqueleto del directorio de personajes: mismas medidas que CharacterDirectory y CharacterCard. */
export function CharacterDirectorySkeleton() {
  return (
    <CatalogSkeleton
      label="Cargando personajes…"
      titleWidth="w-80"
      railCount={10}
      rows={[{ chips: RARITY_CHIPS, sort: true }, { chips: ELEMENT_CHIPS }]}
      card={<PortraitCardSkeleton aspect="3/4" />}
    />
  );
}

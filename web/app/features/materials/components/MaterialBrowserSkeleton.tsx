import { CatalogSkeleton } from "../../../core/components/CatalogSkeleton";

/** Anchos fijos de los chips (render determinista). */
const GROUP_CHIPS = ["w-20", "w-48", "w-36", "w-40", "w-28"];
const RARITY_CHIPS = ["w-20", "w-16", "w-14", "w-14", "w-14"];

/** Esqueleto del catálogo de materiales: mismas medidas que MaterialBrowser y MaterialCard. */
export function MaterialBrowserSkeleton() {
  return (
    <CatalogSkeleton
      label="Cargando materiales…"
      titleWidth="w-72"
      rows={[{ chips: GROUP_CHIPS }, { chips: RARITY_CHIPS }]}
      gridSize="sm"
      groupTitle
      card={
        <li className="relative [--cut:12px]">
          <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
          <span className="chamfer relative m-px flex flex-col items-center gap-2 bg-hull px-3 pt-4 pb-3">
            <span className="block size-16 rounded-xs border border-line bg-hull-2" />
            <span className="block h-4 w-3/4 rounded-xs bg-line" />
            <span className="block h-3 w-8 rounded-xs bg-line" />
            <span className="block h-3 w-1/2 rounded-xs bg-line" />
          </span>
        </li>
      }
    />
  );
}

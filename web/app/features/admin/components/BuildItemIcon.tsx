import Image from "next/image";
import { ASSET_BASE } from "../../../core/utils/assets";

/** Ícono de un cono o set. Es decorativo: el nombre va siempre al lado o en el control. `small` es para las tarjetas del catálogo. */
export function BuildItemIcon({ icon, small = false }: { icon: string; small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`relative block flex-none overflow-hidden rounded-xs bg-void/60 ${small ? "size-10" : "size-14"}`}
    >
      {icon && (
        <Image
          src={`${ASSET_BASE}${icon}`}
          alt=""
          fill
          sizes={small ? "40px" : "56px"}
          className="object-contain"
        />
      )}
    </span>
  );
}

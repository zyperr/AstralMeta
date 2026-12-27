import Image from "next/image";
import { ASSET_BASE } from "../../../core/utils/assets";

/** Ícono de un cono o set. Es decorativo: el nombre va siempre al lado o en el control. */
export function BuildItemIcon({ icon }: { icon: string }) {
  return (
    <span
      aria-hidden="true"
      className="relative block size-14 flex-none overflow-hidden rounded-xs bg-void/60"
    >
      {icon && (
        <Image src={`${ASSET_BASE}${icon}`} alt="" fill sizes="56px" className="object-contain" />
      )}
    </span>
  );
}

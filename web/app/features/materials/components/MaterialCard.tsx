import Link from "next/link";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { Material } from "../interfaces/material.interface";
import { GROUP_LABEL, RARITY_TEXT } from "../utils/material.utils";
import { MaterialIcon } from "./MaterialIcon";

/** Tarjeta de un material en el listado: enlaza a su página. */
export function MaterialCard({ material }: { material: Material }) {
  return (
    <Link
      href={ROUTES.material(material.id)}
      className={`group relative block h-full [--cut:12px] ${FOCUS_RING}`}
    >
      <span
        aria-hidden="true"
        className="chamfer absolute inset-0 block bg-line-strong transition-colors group-hover:bg-brass"
      />
      <span className="chamfer relative m-px flex h-[calc(100%-2px)] flex-col items-center gap-2 bg-hull px-3 pt-4 pb-3 text-center">
        {material.simulatedUniverse && (
          <span
            title="Universo Simulado"
            className="absolute top-2.5 left-2.5 flex size-3 items-center justify-center"
          >
            <span aria-hidden="true" className="size-1.5 rotate-45 bg-brass" />
            <span className="sr-only">Universo Simulado</span>
          </span>
        )}
        <MaterialIcon
          icon={material.icon}
          name={material.name}
          size={64}
          className="size-16 rounded-xs border border-line"
        />
        <span className="text-sm leading-snug text-ivory [text-wrap:balance]">
          {material.name}
        </span>
        <span className={`font-mono text-xs ${RARITY_TEXT[material.rarity]}`}>
          <span aria-hidden="true">★{material.rarity}</span>
          <span className="sr-only">Rareza {material.rarity}</span>
        </span>
        <span className="mt-auto text-xs text-mute">{GROUP_LABEL[material.group]}</span>
      </span>
    </Link>
  );
}

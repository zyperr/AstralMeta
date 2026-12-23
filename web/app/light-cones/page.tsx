import type { Metadata } from "next";
import { LightConeBrowser } from "../features/light-cones/components/LightConeBrowser";
import { one, type SearchParams } from "../core/utils/search-params";
import { getLightCones } from "../features/light-cones/services/light-cone.service";
import { parseFilters } from "../features/light-cones/utils/light-cone.adapter";
import { ROUTES } from "../core/utils/routes";

export const metadata: Metadata = {
  title: "Conos de luz",
  description:
    "Catálogo de conos de luz de Honkai: Star Rail con efectos pasivos por superposición, estadísticas base y mejores portadores.",
  alternates: { canonical: ROUTES.lightCones },
};

interface LightConesPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function LightConesPage({ searchParams }: LightConesPageProps) {
  const [catalog, params] = await Promise.all([getLightCones(), searchParams]);
  // Viene del buscador global (Ctrl+K): cono que debe quedar seleccionado.
  const cono = one(params.cono);

  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal">
      <LightConeBrowser
        key={cono ?? "catalogo"}
        catalog={catalog}
        initialFilters={parseFilters(params)}
        initialSelectedId={cono ?? null}
      />
    </div>
  );
}

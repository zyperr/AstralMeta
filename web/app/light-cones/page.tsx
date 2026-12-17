import type { Metadata } from "next";
import { LightConeBrowser } from "../features/light-cones/components/LightConeBrowser";
import type { SearchParams } from "../core/utils/search-params";
import { getLightCones } from "../features/light-cones/services/light-cone.service";
import { parseFilters } from "../features/light-cones/utils/light-cone.adapter";
import "../features/light-cones/styles/light-cones.css";

export const metadata: Metadata = {
  title: "Conos de luz | AstralMeta",
  description:
    "Catálogo de conos de luz de Honkai: Star Rail con efectos pasivos por superposición, estadísticas base y mejores portadores.",
};

interface LightConesPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function LightConesPage({ searchParams }: LightConesPageProps) {
  const [catalog, params] = await Promise.all([getLightCones(), searchParams]);

  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal">
      <LightConeBrowser catalog={catalog} initialFilters={parseFilters(params)} />
    </div>
  );
}

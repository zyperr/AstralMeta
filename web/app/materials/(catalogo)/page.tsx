import type { Metadata } from "next";
import { MaterialBrowser } from "../../features/materials/components/MaterialBrowser";
import { getMaterials } from "../../features/materials/services/material.service";
import { parseFilters } from "../../features/materials/utils/material.adapter";
import type { SearchParams } from "../../core/utils/search-params";
import { ROUTES } from "../../core/utils/routes";

export const metadata: Metadata = {
  title: "Materiales de progresión",
  description:
    "Catálogo de materiales de progresión de Honkai: Star Rail. Busca un material y descubre en qué dominios, niveles de Equilibrio y enemigos puedes conseguirlo.",
  alternates: { canonical: ROUTES.materials },
};

interface MaterialsPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function MaterialsPage({ searchParams }: MaterialsPageProps) {
  const [materials, params] = await Promise.all([getMaterials(), searchParams]);

  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal">
      <MaterialBrowser materials={materials} initialFilters={parseFilters(params)} />
    </div>
  );
}

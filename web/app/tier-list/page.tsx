import type { Metadata } from "next";
import { TierListBrowser } from "../features/tier-list/components/TierListBrowser";
import { getTierModes } from "../features/tier-list/services/tier-list.service";
import { parseFilters } from "../features/tier-list/utils/tier-list.adapter";
import type { SearchParams } from "../core/utils/search-params";
import { ROUTES } from "../core/utils/routes";

export const metadata: Metadata = {
  title: "Tier list",
  description:
    "Tier list de Honkai: Star Rail por modo de juego: Recuerdo turbulento, Pura ficción y Espejismo apocalíptico. Filtra por elemento o vía y abre cada personaje.",
  alternates: { canonical: ROUTES.tierList },
};

interface TierListPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function TierListPage({ searchParams }: TierListPageProps) {
  const [modes, params] = await Promise.all([getTierModes(), searchParams]);

  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal">
      <TierListBrowser modes={modes} initialFilters={parseFilters(params)} />
    </div>
  );
}

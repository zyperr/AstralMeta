import type { Metadata } from "next";
import { requireAdmin } from "../../core/services/session.service";
import type { SearchParams } from "../../core/utils/search-params";
import { ContentOverview } from "../../features/admin/components/ContentOverview";
import { getContentStatus } from "../../features/admin/services/content-status.service";
import { parseFilters } from "../../features/admin/utils/content-status.filters";

// Absoluto: la plantilla de un layout no alcanza a la página de su mismo segmento.
export const metadata: Metadata = { title: { absolute: "Contenido | Panel AstralMeta" } };

interface ContentPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function ContentPage({ searchParams }: ContentPageProps) {
  await requireAdmin();
  const [status, params] = await Promise.all([getContentStatus(), searchParams]);

  return <ContentOverview status={status} initialFilters={parseFilters(params)} />;
}

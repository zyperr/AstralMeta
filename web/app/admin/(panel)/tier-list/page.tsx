import type { Metadata } from "next";
import { requireAdmin } from "../../../core/services/session.service";
import type { SearchParams } from "../../../core/utils/search-params";
import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import { PUBLISH_BAR_SPACE } from "../../../features/admin/components/panel-ui";
import { TierEditor } from "../../../features/admin/components/TierEditor";
import { TierEditorHeader } from "../../../features/admin/components/TierEditorHeader";
import { TierProblems } from "../../../features/admin/components/TierProblems";
import { loadEditableContent } from "../../../features/admin/services/content.service";
import { getContentStatus } from "../../../features/admin/services/content-status.service";
import { emptyMessage } from "../../../features/admin/utils/content-status.labels";
import { parseMode, toTierDraft } from "../../../features/admin/utils/tier-draft";

export const metadata: Metadata = { title: "Tier list" };

interface TierListAdminPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function TierListAdminPage({ searchParams }: TierListAdminPageProps) {
  await requireAdmin();
  const mode = parseMode(await searchParams);
  const [status, content] = await Promise.all([
    getContentStatus(),
    loadEditableContent({ kind: "tiers", mode }),
  ]);
  if (!content) throw new ServiceUnavailableError("No se pudo leer la tier list.");

  const result = toTierDraft(content.raw, status.characters, mode);
  const editable = result.ok && status.characters.length > 0;

  return (
    <main className={`mx-auto w-full max-w-[1240px] px-4 pt-7 ${editable ? PUBLISH_BAR_SPACE : "pb-12"}`}>
      <TierEditorHeader mode={mode} />
      {!result.ok ? (
        <TierProblems problems={result.problems} />
      ) : editable ? (
        // key por modo y nunca por versión: publicar no debe volver a montar el editor.
        <TierEditor
          key={mode}
          mode={mode}
          characters={status.characters}
          initial={result.draft}
          version={content.version}
        />
      ) : (
        <p className="border border-dashed border-line-strong px-5 py-7 text-center text-mute">
          {emptyMessage(0, "")}
        </p>
      )}
    </main>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "../../../../core/services/session.service";
import type { SearchParams } from "../../../../core/utils/search-params";
import { BuildSection } from "../../../../features/admin/components/BuildSection";
import { CharacterScreen } from "../../../../features/admin/components/CharacterScreen";
import { SummaryBlocked } from "../../../../features/admin/components/SummaryBlocked";
import { SummaryEditor } from "../../../../features/admin/components/SummaryEditor";
import { loadEditableContent } from "../../../../features/admin/services/content.service";
import { getPanelStatus } from "../../../../features/admin/services/panel-status.service";
import { parseCharacterId, parseSection } from "../../../../features/admin/utils/character-section";
import { readSummaryDraft } from "../../../../features/admin/utils/summary-draft";

interface CharacterEditorPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}

// El título distinto por personaje hace que Next anuncie el cambio a los lectores de pantalla.
export async function generateMetadata({
  params,
  searchParams,
}: CharacterEditorPageProps): Promise<Metadata> {
  await requireAdmin();
  const characterId = parseCharacterId((await params).id);
  const character =
    characterId === null
      ? undefined
      : (await getPanelStatus()).characters.find((item) => item.id === characterId);
  if (!character) return { title: "Personaje no encontrado" };

  const section = parseSection(await searchParams) === "resumen" ? "Resumen" : "Build";
  return { title: `${section} de ${character.name}` };
}

export default async function CharacterEditorPage({ params, searchParams }: CharacterEditorPageProps) {
  await requireAdmin();
  const characterId = parseCharacterId((await params).id);
  if (characterId === null) notFound();
  const section = parseSection(await searchParams);

  const [status, content] = await Promise.all([
    getPanelStatus(),
    section === "resumen" ? loadEditableContent({ kind: "summary", characterId }) : undefined,
  ]);
  const character = status.characters.find((item) => item.id === characterId);
  if (!character || content === null) notFound();

  // Sin contenido pedido, la sección es la de build.
  const summary = content && { ...readSummaryDraft(content.raw), version: content.version };

  return (
    <CharacterScreen
      character={character}
      characters={status.characters}
      section={section}
      hasPublishBar={summary?.ok === true}
    >
      {!summary ? (
        <BuildSection />
      ) : summary.ok ? (
        // Sin la versión en la key: un refresco no debe pisar lo que se está escribiendo.
        <SummaryEditor
          key={`${characterId}-resumen`}
          characterId={characterId}
          initial={summary.draft}
          version={summary.version}
        />
      ) : (
        <SummaryBlocked reasons={summary.reasons} />
      )}
    </CharacterScreen>
  );
}

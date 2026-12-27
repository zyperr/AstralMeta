import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "../../../../core/services/session.service";
import type { SearchParams } from "../../../../core/utils/search-params";
import { BuildEditor } from "../../../../features/admin/components/BuildEditor";
import { CharacterScreen } from "../../../../features/admin/components/CharacterScreen";
import { EditorBlocked } from "../../../../features/admin/components/EditorBlocked";
import { SummaryEditor } from "../../../../features/admin/components/SummaryEditor";
import type { PanelCharacter } from "../../../../features/admin/interfaces/content-status.interface";
import {
  getBuildCatalog,
  getMainStatOptions,
  loadEditableContent,
} from "../../../../features/admin/services/content.service";
import { getPanelStatus } from "../../../../features/admin/services/panel-status.service";
import { readBuildDraft } from "../../../../features/admin/utils/build-draft";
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

async function loadSummary(characterId: number) {
  const content = await loadEditableContent({ kind: "summary", characterId });
  if (!content) return null;
  const { raw, version } = content;
  return { section: "resumen" as const, read: readSummaryDraft(raw), version };
}

async function loadBuild(characterId: number) {
  const [content, catalog, mainStatOptions] = await Promise.all([
    loadEditableContent({ kind: "builds", characterId }),
    getBuildCatalog(),
    getMainStatOptions(),
  ]);
  if (!content) return null;
  const { raw, version } = content;
  return { section: "build" as const, read: readBuildDraft(raw), version, catalog, mainStatOptions };
}

type SectionContent = NonNullable<Awaited<ReturnType<typeof loadSummary | typeof loadBuild>>>;

// Las key no llevan la versión: un refresco no debe pisar lo que se está escribiendo.
function renderEditor(content: SectionContent, { id, path, pathLabel }: PanelCharacter) {
  if (content.section === "resumen") {
    const { read, version } = content;
    return read.ok ? (
      <SummaryEditor key={`${id}-resumen`} characterId={id} initial={read.draft} version={version} />
    ) : (
      <EditorBlocked section="resumen" reasons={read.reasons} />
    );
  }
  const { read, version, catalog, mainStatOptions } = content;
  return read.ok ? (
    <BuildEditor
      key={`${id}-build`}
      characterId={id}
      path={path && { id: path, label: pathLabel }}
      catalog={catalog}
      mainStatOptions={mainStatOptions}
      initial={read.draft}
      version={version}
    />
  ) : (
    <EditorBlocked section="build" reasons={read.reasons} />
  );
}

export default async function CharacterEditorPage({ params, searchParams }: CharacterEditorPageProps) {
  await requireAdmin();
  const characterId = parseCharacterId((await params).id);
  if (characterId === null) notFound();
  const section = parseSection(await searchParams);

  const [status, content] = await Promise.all([
    getPanelStatus(),
    section === "resumen" ? loadSummary(characterId) : loadBuild(characterId),
  ]);
  const character = status.characters.find((item) => item.id === characterId);
  if (!character || !content) notFound();

  return (
    <CharacterScreen
      character={character}
      characters={status.characters}
      section={section}
      hasPublishBar={content.read.ok}
    >
      {renderEditor(content, character)}
    </CharacterScreen>
  );
}

import type { Metadata } from "next";
import { CharacterDirectory } from "../../features/characters/components/CharacterDirectory";
import { getCharacterGallery } from "../../features/characters/services/character.service";
import { parseFilters } from "../../features/characters/utils/character.adapter";
import type { SearchParams } from "../../core/utils/search-params";
import { ROUTES } from "../../core/utils/routes";

export const metadata: Metadata = {
  title: "Directorio de personajes",
  description:
    "Todos los personajes de Honkai: Star Rail con su elemento, vía y rareza. Filtra la lista y abre cada perfil para ver estadísticas y habilidades.",
  alternates: { canonical: ROUTES.characters },
};

interface CharactersPageProps {
  searchParams: Promise<SearchParams>;
}

export default async function CharactersDirectoryPage({ searchParams }: CharactersPageProps) {
  const [characters, params] = await Promise.all([getCharacterGallery(), searchParams]);

  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal">
      <CharacterDirectory characters={characters} initialFilters={parseFilters(params)} />
    </div>
  );
}

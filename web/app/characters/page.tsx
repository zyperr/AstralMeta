import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import { CharacterDirectory } from "../features/characters/components/CharacterDirectory";
import { getCharacterGallery } from "../features/characters/services/character.service";
import { parseFilters } from "../features/characters/utils/character.adapter";

const sora = Sora({ subsets: ["latin"], variable: "--font-sora", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: "Directorio de personajes | AstralMeta",
  description:
    "Todos los personajes de Honkai: Star Rail con su elemento, vía y rareza. Filtrá la lista y abrí cada perfil para ver estadísticas y habilidades.",
};

interface CharactersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function CharactersDirectoryPage({ searchParams }: CharactersPageProps) {
  const [characters, params] = await Promise.all([getCharacterGallery(), searchParams]);

  return (
    <div
      className={`${sora.variable} ${inter.variable} min-h-screen bg-slate-900 font-body text-slate-50 antialiased`}
    >
      <CharacterDirectory characters={characters} initialFilters={parseFilters(params)} />
    </div>
  );
}

import { CharacterCard } from "../features/characters/components/CharacterCard";
import { getCharacters } from "../features/characters/services/character.service";
import Link from "next/link";

interface CharactersPageProps {
  searchParams: Promise<{ page?: string }>;
}

export default async function CharactersDirectoryPage({
  searchParams,
}: CharactersPageProps) {
  // 2. Leemos la página actual de la URL, si no existe, por defecto es la 1
  const currentPage = Number((await searchParams).page) || 1;

  // 3. Pasamos esa página dinámica a tu servicio
  const response = await getCharacters(currentPage, 10);
  const characters = response.data;
  const meta = response.meta;

  return (
    <main className="p-3 m-4">
      <h1 className="text-3xl font-bold mb-8 text-center text-white">
        Directorio de Star Rail
      </h1>

      {/* Aquí irá la barra de búsqueda y filtros más adelante */}
      <div className="mb-6 h-12 border border-gray-700 rounded bg-gray-900 flex items-center justify-center text-gray-500">
        [ Espacio reservado para los filtros de Vía y Elemento ]
      </div>

      {/* Grilla de Personajes */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-6">
        {characters.map((char) => (
          <Link key={char.id} href={`/characters/${char.id}`} className="group">
            <CharacterCard key={char.id} character={char} />
          </Link>
        ))}
      </div>

      {/* 4. Controles de Paginación */}
      <div className="mt-12 flex items-center justify-center gap-6 text-gray-300">
        {/* Botón Anterior (Se deshabilita si estamos en la página 1) */}
        {currentPage > 1 ? (
          <Link
            href={`/characters?page=${currentPage - 1}`}
            className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded transition-colors"
          >
            Anterior
          </Link>
        ) : (
          <span className="px-4 py-2 bg-gray-900 text-gray-600 rounded cursor-not-allowed">
            Anterior
          </span>
        )}

        {/* Indicador de página */}
        <span className="font-medium">
          Página {meta.page} de {meta.last_page}
        </span>

        {/* Botón Siguiente (Se deshabilita si llegamos a la última página) */}
        {currentPage < meta.last_page ? (
          <Link
            href={`/characters?page=${currentPage + 1}`}
            className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded transition-colors"
          >
            Siguiente
          </Link>
        ) : (
          <span className="px-4 py-2 bg-gray-900 text-gray-600 rounded cursor-not-allowed">
            Siguiente
          </span>
        )}
      </div>
    </main>
  );
}

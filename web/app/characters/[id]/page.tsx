import { getCharacterById } from '@/app/features/characters/services/character.service';
import { getElementColor } from '@/app/features/characters/utils/color.utils';
import Link from 'next/link';

// 1. Definimos que los parámetros de la URL son una Promesa que contiene un 'id'
interface CharacterPageProps {
  params: Promise<{ id: string }>;
}

export default async function CharacterDetailPage({ params }: CharacterPageProps) {
  // 2. Desenvolvemos la promesa para leer el ID
  const resolvedParams = await params;
  const characterId = parseInt(resolvedParams.id, 10);
  // 3. Buscamos al personaje en tu API de NestJS
const character = await getCharacterById(characterId);
  const themeColor = getElementColor(character.element);

  return (
    <main className="min-h-screen p-8 text-white flex flex-col items-center">
      {/* Botón para volver atrás */}
      <div className="w-full max-w-4xl mb-8">
        <Link href="/characters" className="text-gray-400 hover:text-white transition-colors">
          ← Volver al directorio
        </Link>
      </div>

      {/* Tarjeta de Detalles (Maquetación inicial básica) */}
      <div className="w-full max-w-4xl bg-gray-900 border border-gray-700 rounded-xl p-8 flex flex-col md:flex-row gap-8">
        
        {/* Columna Izquierda: Retrato */}
        <div className="w-full md:w-1/3 flex flex-col items-center">
          <img 
            src={character.portrait || character.preview} 
            alt={character.name} 
            className="w-full object-contain drop-shadow-lg"
          />
        </div>

        {/* Columna Derecha: Información */}
        <div className="w-full md:w-2/3 flex flex-col justify-center">
          <h1 className="text-4xl font-bold mb-2">{character.name}</h1>
          <p className="text-xl font-medium mb-6" style={{ color: themeColor }}>
            {character.element} • {character.path}
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-800 p-4 rounded">
              <span className="text-gray-400 text-sm">Rareza</span>
              <p className="text-xl">⭐ {character.rarity}</p>
            </div>
            <div className="bg-gray-800 p-4 rounded">
              <span className="text-gray-400 text-sm">Max SP</span>
              <p className="text-xl">{character.max_sp || 'N/A'}</p>
            </div>
          </div>
        </div>
        
      </div>
    </main>
  );
}
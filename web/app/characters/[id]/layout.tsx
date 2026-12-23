import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCharacterById } from "../../features/characters/services/character.service";

const ID_PATTERN = /^\d+$/;

/** Devuelve el personaje o null si el id es inválido o no existe (petición compartida por React cache). */
async function findCharacter(id: string) {
  if (!ID_PATTERN.test(id)) return null;
  return getCharacterById(parseInt(id, 10));
}

/**
 * El notFound() del layout impide que corra el generateMetadata de la página,
 * así que el título del 404 se define acá. Si el personaje existe, no aporta nada.
 */
export async function generateMetadata({ params }: LayoutProps<"/characters/[id]">): Promise<Metadata> {
  const { id } = await params;
  const character = await findCharacter(id);
  if (!character) return { title: "Personaje no encontrado", robots: { index: false } };
  return {};
}

/**
 * Valida el personaje antes del boundary de loading.tsx: así un id inexistente
 * responde 404 real y no un 200 con el shell de carga. La petición se comparte
 * con generateMetadata y la página (getCharacterById usa React cache).
 */
export default async function CharacterLayout({ children, params }: LayoutProps<"/characters/[id]">) {
  const { id } = await params;
  const character = await findCharacter(id);
  if (!character) notFound();

  return children;
}

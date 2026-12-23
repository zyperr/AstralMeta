import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMaterialById } from "../../features/materials/services/material.service";

const ID_PATTERN = /^\d+$/;

/** Devuelve el material o null si el id es inválido o no existe (petición compartida por React cache). */
async function findMaterial(id: string) {
  if (!ID_PATTERN.test(id)) return null;
  return getMaterialById(parseInt(id, 10));
}

/**
 * El notFound() del layout impide que corra el generateMetadata de la página,
 * así que el título del 404 se define acá. Si el material existe, no aporta nada.
 */
export async function generateMetadata({ params }: LayoutProps<"/materials/[id]">): Promise<Metadata> {
  const { id } = await params;
  const material = await findMaterial(id);
  if (!material) return { title: "Material no encontrado", robots: { index: false } };
  return {};
}

/**
 * Valida el material antes del boundary de loading.tsx: así un id inexistente
 * responde 404 real y no un 200 con el shell de carga. La petición se comparte
 * con generateMetadata y la página (getMaterialById usa React cache).
 */
export default async function MaterialLayout({ children, params }: LayoutProps<"/materials/[id]">) {
  const { id } = await params;
  const material = await findMaterial(id);
  if (!material) notFound();

  return children;
}

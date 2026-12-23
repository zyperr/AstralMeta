import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SkyOrbits } from "../../core/components/SkyOrbits";
import { gameTextToParagraphs } from "../../core/utils/game-text";
import { ROUTES } from "../../core/utils/routes";
import { BASE_OPEN_GRAPH } from "../../core/utils/site";
import { FOCUS_RING } from "../../core/utils/ui";
import { MaterialCharacters } from "../../features/materials/components/MaterialCharacters";
import { MaterialDescription } from "../../features/materials/components/MaterialDescription";
import { MaterialIcon } from "../../features/materials/components/MaterialIcon";
import { MaterialEnemies } from "../../features/materials/components/MaterialEnemies";
import { MaterialSources } from "../../features/materials/components/MaterialSources";
import { getMaterialById } from "../../features/materials/services/material.service";
import { H2, HEADING_RULE } from "../../features/materials/utils/material.styles";
import { GROUP_LABEL, RARITY_TEXT } from "../../features/materials/utils/material.utils";

interface MaterialPageProps {
  params: Promise<{ id: string }>;
}

const ID_PATTERN = /^\d+$/;

const CHIP =
  "inline-flex h-[34px] items-center gap-1.5 rounded-xs border border-line bg-hull px-3 text-[13.5px] text-soft";

export async function generateMetadata({ params }: MaterialPageProps): Promise<Metadata> {
  const { id } = await params;
  const material = ID_PATTERN.test(id) ? await getMaterialById(parseInt(id, 10)) : null;
  if (!material) return { title: "Material no encontrado", robots: { index: false } };

  const clean = material.description ? gameTextToParagraphs(material.description).join(" ") : "";
  const title = material.name;
  const description =
    clean ||
    `${material.name}: material de ${material.rarity}★ del grupo "${GROUP_LABEL[material.group]}" en Honkai: Star Rail. Consulta en qué dominios y enemigos puedes conseguirlo.`;
  const canonical = ROUTES.material(material.id);
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      ...BASE_OPEN_GRAPH,
      title,
      description,
      url: canonical,
      images: material.icon ? [{ url: material.icon, alt: material.name }] : undefined,
    },
  };
}

export default async function MaterialDetailPage({ params }: MaterialPageProps) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) notFound();

  const material = await getMaterialById(parseInt(id, 10));
  if (!material) notFound();

  const hasSources =
    material.domainGroups.length > 0 ||
    material.enemies.length > 0 ||
    material.comeFrom.length > 0;

  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal">
      <SkyOrbits />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Link
          href={ROUTES.materials}
          className={`inline-flex h-10 items-center gap-1.5 text-sm text-mute transition-colors hover:text-ivory ${FOCUS_RING}`}
        >
          <span aria-hidden="true">←</span> Volver a materiales
        </Link>

        <section aria-label="Resumen del material" className="mt-4">
          <div className="flex items-center gap-5">
            <MaterialIcon
              icon={material.icon}
              name={material.name}
              size={112}
              className="size-24 rounded-xs border border-line-strong sm:size-28"
            />
            <h1
              className={`min-w-0 flex-1 font-display text-3xl font-bold [text-wrap:balance] md:text-4xl ${HEADING_RULE} pb-5`}
            >
              {material.name}
            </h1>
          </div>

          <ul className="mt-6 flex flex-wrap items-center gap-2">
            <li className={CHIP}>{GROUP_LABEL[material.group]}</li>
            <li className={`${CHIP} font-mono ${RARITY_TEXT[material.rarity]}`}>
              <span aria-hidden="true">★{material.rarity}</span>
              <span className="sr-only">Rareza {material.rarity}</span>
            </li>
          </ul>

          {material.description && (
            <div className="mt-6 max-w-prose">
              <MaterialDescription description={material.description} />
            </div>
          )}
        </section>

        <div className="mt-12 grid gap-12">
          <MaterialCharacters characters={material.characters} />
          {hasSources ? (
            <>
              <MaterialSources material={material} />
              <MaterialEnemies enemies={material.enemies} />
            </>
          ) : (
            <section aria-labelledby="sources-heading">
              <h2 id="sources-heading" className={H2}>
                Dónde conseguirlo
              </h2>
              <p className="mt-5 border border-dashed border-line-strong px-6 py-8 text-mute">
                Todavía no hay fuentes registradas para este material.
              </p>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

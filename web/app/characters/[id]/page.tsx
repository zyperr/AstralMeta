import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { CharacterBuilds } from "../../features/characters/components/CharacterBuilds";
import { CharacterEidolons } from "../../features/characters/components/CharacterEidolons";
import { CharacterIntro } from "../../features/characters/components/CharacterIntro";
import { CharacterMaterials } from "../../features/characters/components/CharacterMaterials";
import { CharacterPortrait } from "../../features/characters/components/CharacterPortrait";
import { CharacterSkills } from "../../features/characters/components/CharacterSkills";
import { CharacterStats } from "../../features/characters/components/CharacterStats";
import { CharacterTeamsSection } from "../../features/characters/components/CharacterTeamsSection";
import { CharacterTeamsSkeleton } from "../../features/characters/components/CharacterTeamsSkeleton";
import { CharacterSummary } from "../../features/characters/components/CharacterSummary";
import { GenderSelector } from "../../features/characters/components/GenderSelector";
import { getCharacterById } from "../../features/characters/services/character.service";
import { getExpTable } from "../../features/characters/services/progression.service";
import { parseGender } from "../../features/characters/utils/character.adapter";
import { usesEnergy } from "../../features/characters/utils/character.skill-chips";
import { toSummaryCard } from "../../features/characters/utils/character.summary";
import { PathGlyph } from "../../core/components/PathGlyph";
import { Stars } from "../../core/components/Stars";
import { SkyOrbits } from "../../core/components/SkyOrbits";
import type { SearchParams } from "../../core/utils/search-params";
import { ELEMENTS, PATHS, RARITY_STYLE } from "../../core/utils/game.meta";
import { ROUTES } from "../../core/utils/routes";
import { BASE_OPEN_GRAPH } from "../../core/utils/site";
import { FOCUS_RING } from "../../core/utils/ui";

interface CharacterPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}

const ID_PATTERN = /^\d+$/;

/** Línea de latón con rombo bajo el título (igual que PageHeader). */
const HEADING_RULE =
  "relative before:absolute before:bottom-[-4px] before:left-0 before:size-[9px] before:rotate-45 before:bg-brass after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-linear-to-r after:from-brass after:via-line after:via-35% after:to-transparent";
const H2 = `font-display text-2xl font-semibold pb-3 ${HEADING_RULE}`;
const CHIP =
  "inline-flex h-7 items-center gap-1 rounded-xs border border-line bg-hull px-2 text-xs text-soft md:h-[34px] md:gap-1.5 md:px-3 md:text-[13.5px]";

export async function generateMetadata({ params }: Pick<CharacterPageProps, "params">): Promise<Metadata> {
  const { id } = await params;
  const character = ID_PATTERN.test(id) ? await getCharacterById(parseInt(id, 10)) : null;
  if (!character) return { title: "Personaje no encontrado", robots: { index: false } };

  const element = ELEMENTS[character.element].label;
  const path = PATHS[character.path].label;
  const title = `${character.name} (${path}, ${element})`;
  const description = `Perfil de ${character.name} en Honkai: Star Rail: personaje de ${character.rarity}★, elemento ${element} y vía ${path}. Estadísticas base de PV, ATQ, DEF y VEL del nivel 1 al 80.`;
  const canonical = ROUTES.character(character.id);
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      ...BASE_OPEN_GRAPH,
      title,
      description,
      url: canonical,
      images: character.image ? [{ url: character.image, alt: character.name }] : undefined,
    },
  };
}

export default async function CharacterDetailPage({
  params,
  searchParams,
}: CharacterPageProps) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) notFound();

  // La tabla de EXP se pide en paralelo; si falla, la sección de materiales se muestra sin EXP.
  const [character, expTable] = await Promise.all([
    getCharacterById(parseInt(id, 10)),
    getExpTable().catch(() => null),
  ]);
  if (!character) notFound();

  const { materialCosts } = character;
  const hasMaterials =
    materialCosts.ascensions.some((stage) => stage.length > 0) ||
    materialCosts.skills.some((skill) => skill.steps.some((step) => step.materials.length > 0));

  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];
  const hasEnergy = usesEnergy([...character.skills, ...(character.enhancedSkills ?? [])]);
  const summaryCard = toSummaryCard(character.builds, character.summary);

  // Solo el Trazacaminos tiene versión femenina: el resto ignora el parámetro.
  const gender = character.altImages ? parseGender(await searchParams) : "male";
  const portraitSrc =
    gender === "female" && character.altImages ? character.altImages.image : character.image;
  const portraitAlt = character.altImages
    ? `${character.name}, versión ${gender === "female" ? "femenina" : "masculina"}`
    : character.name;

  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal">
      <SkyOrbits />
      <main className="mx-auto max-w-5xl px-4 pt-2 pb-6 sm:px-6 sm:pb-8 md:pt-8">
        <Link
          href={ROUTES.characters}
          className={`inline-flex h-10 items-center gap-1.5 text-sm text-mute transition-colors hover:text-ivory ${FOCUS_RING}`}
        >
          <span aria-hidden="true">←</span> Volver al directorio
        </Link>

        <section
          style={{ "--el": element.color } as CSSProperties}
          className={`mt-2 grid grid-cols-[clamp(88px,32vw,116px)_minmax(0,1fr)] items-center gap-x-3 gap-y-2 md:mt-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10${summaryCard ? " md:items-start" : ""}`}
        >
          <div className="relative row-span-2 aspect-[3/4] w-full [--cut:14px] md:row-span-1 md:[--cut:22px]">
            <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
            <div className="chamfer absolute inset-px overflow-hidden bg-hull">
              <div
                aria-hidden="true"
                className="absolute inset-0 [background:radial-gradient(75%_55%_at_50%_40%,color-mix(in_srgb,var(--el)_34%,transparent),transparent_72%)]"
              />
              <CharacterPortrait src={portraitSrc} alt={portraitAlt} />
            </div>
          </div>

          {/* En móvil estos hijos son celdas de la grilla (contents); desde md forman la columna
              derecha y la descripción sube con `order`. No cambia el orden del foco: la
              descripción y el resumen no tienen elementos enfocables. */}
          <div className="contents md:flex md:flex-col">
            <div className="min-w-0 self-end md:self-auto">
              <h1
                className={`font-display text-[clamp(1.25rem,7vw,1.625rem)] leading-tight font-bold break-words [text-wrap:balance] md:text-5xl md:leading-none ${HEADING_RULE} pb-3 md:pb-5`}
              >
                {character.name}
              </h1>
              {character.altImages && (
                <div className="mt-3 md:mt-5">
                  <GenderSelector characterId={character.id} gender={gender} />
                </div>
              )}
            </div>
            <ul className="flex min-w-0 flex-wrap items-center gap-1.5 self-start md:order-2 md:mt-5 md:gap-2 md:self-auto">
              <li className={CHIP}>
                <span aria-hidden="true" className="size-2.5 rounded-full bg-(--el)" />
                {element.label}
              </li>
              <li
                style={{ "--path": path.color } as CSSProperties}
                className={CHIP}
              >
                <PathGlyph path={character.path} className="size-4 flex-none text-(--path)" />
                {path.label}
              </li>
              <li className={CHIP}>
                <Stars
                  count={character.rarity}
                  size={16}
                  className={RARITY_STYLE[character.rarity].chip}
                />
              </li>
              {character.energy !== null && (
                <li className={CHIP} title={hasEnergy ? "Energía necesaria para la definitiva" : "Coste de la definitiva"}>
                  <span className="text-mute">
                    {hasEnergy ? "Energía" : "Coste"}<span className="max-md:sr-only"> de definitiva</span>
                  </span>
                  <span className="font-mono text-ivory">{character.energy}</span>
                </li>
              )}
            </ul>
            {summaryCard && (
              <div className="col-span-2 mt-1 min-w-0 md:order-2 md:mt-5">
                <CharacterSummary card={summaryCard} />
              </div>
            )}
            {character.intro && (
              <div className="col-span-2 mt-1 min-w-0 md:order-1 md:mt-5">
                <CharacterIntro intro={character.intro} gender={gender} />
              </div>
            )}
          </div>
        </section>

        <section className="mt-10" aria-labelledby="relics-heading">
          <h2 id="relics-heading" className={H2}>
            Build recomendada
          </h2>
          <div className="mt-5">
            {character.builds ? (
              <CharacterBuilds
                builds={character.builds}
                characterName={character.name}
                characterElement={character.element}
              />
            ) : (
              <div className="border border-dashed border-line-strong bg-hull/50 p-5">
                <p className="text-soft">
                  Todavía no hay una build recomendada para este personaje.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="mt-10" aria-labelledby="stats-heading">
          <h2 id="stats-heading" className={H2}>
            Estadísticas base
          </h2>
          <div className="mt-5">
            <CharacterStats promotions={character.promotions} elementColor={element.color} />
          </div>
        </section>

        <Suspense fallback={<CharacterTeamsSkeleton />}>
          <CharacterTeamsSection characterId={character.id} characterName={character.name} />
        </Suspense>

        <section className="mt-10" aria-labelledby="skills-heading">
          <h2 id="skills-heading" className={H2}>
            Habilidades
          </h2>
          <div className="mt-5">
            <CharacterSkills
              skills={character.skills}
              enhancedSkills={character.enhancedSkills}
              traces={character.traces}
              enhancedTraces={character.enhancedTraces}
              characterName={character.name}
              elementColor={element.color}
              energy={character.energy}
              gender={gender}
            />
          </div>
        </section>

        {character.eidolons.length > 0 && (
          <section className="mt-10" aria-labelledby="eidolons-heading">
            <h2 id="eidolons-heading" className={H2}>
              Eidolones
            </h2>
            <div className="mt-5">
              <CharacterEidolons
                eidolons={character.eidolons}
                characterName={character.name}
                gender={gender}
              />
            </div>
          </section>
        )}

        {hasMaterials && (
          <section className="mt-10" aria-labelledby="materials-heading">
            <h2 id="materials-heading" className={H2}>
              Materiales
            </h2>
            <p className="mt-5 text-mute">
              Elige tu progreso actual y el objetivo para ver los materiales que necesitas.
            </p>
            <div className="mt-4">
              <CharacterMaterials
                costs={materialCosts}
                expTable={expTable}
                characterName={character.name}
              />
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

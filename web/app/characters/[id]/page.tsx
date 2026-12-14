import type { Metadata } from "next";
import { Inter, Sora } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { CharacterStats } from "../../features/characters/components/CharacterStats";
import { getCharacterById } from "../../features/characters/services/character.service";
import { ELEMENTS } from "../../features/characters/utils/character.meta";
import { PathGlyph } from "../../features/light-cones/components/PathGlyph";
import { Stars } from "../../features/light-cones/components/Stars";
import { PATHS } from "../../features/light-cones/utils/light-cone.utils";

const sora = Sora({ subsets: ["latin"], variable: "--font-sora", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

interface CharacterPageProps {
  params: Promise<{ id: string }>;
}

const ID_PATTERN = /^\d+$/;

export async function generateMetadata({ params }: CharacterPageProps): Promise<Metadata> {
  const { id } = await params;
  const character = ID_PATTERN.test(id) ? await getCharacterById(parseInt(id, 10)) : null;
  if (!character) return { title: "Personaje no encontrado | AstralMeta" };

  const element = ELEMENTS[character.element].label;
  const path = PATHS[character.path].label;
  return {
    title: `${character.name} (${path}, ${element}) | AstralMeta`,
    description: `Perfil de ${character.name} en Honkai: Star Rail: personaje de ${character.rarity}★, elemento ${element} y vía ${path}. Estadísticas base de PV, ATQ, DEF y VEL del nivel 1 al 80.`,
  };
}

export default async function CharacterDetailPage({ params }: CharacterPageProps) {
  const { id } = await params;
  if (!ID_PATTERN.test(id)) notFound();

  const character = await getCharacterById(parseInt(id, 10));
  if (!character) notFound();

  const element = ELEMENTS[character.element];
  const path = PATHS[character.path];

  return (
    <div
      className={`${sora.variable} ${inter.variable} min-h-screen bg-slate-900 font-body text-slate-50 antialiased`}
    >
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        <Link
          href="/characters"
          className="inline-flex h-10 items-center rounded-lg text-sm text-slate-300 outline-none hover:text-slate-50 focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
        >
          ← Volver al directorio
        </Link>

        <section
          style={{ "--el": element.color } as CSSProperties}
          className="mt-4 grid items-center gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10"
        >
          <div className="relative mx-auto aspect-[3/4] w-full max-w-sm md:max-w-none">
            <div
              aria-hidden="true"
              className="absolute inset-0 [background:radial-gradient(75%_55%_at_50%_40%,color-mix(in_srgb,var(--el)_34%,transparent),transparent_72%)]"
            />
            <Image
              src={character.image}
              alt={character.name}
              fill
              priority
              sizes="(min-width: 768px) 40vw, (min-width: 384px) 384px, 100vw"
              className="object-contain object-top"
            />
          </div>

          <div>
            <h1 className="font-display text-4xl font-bold [text-wrap:balance] md:text-5xl">
              {character.name}
            </h1>
            <ul className="mt-5 flex flex-wrap items-center gap-2 text-sm text-slate-100">
              <li className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800 py-1.5 pr-3 pl-2.5">
                <span aria-hidden="true" className="size-2.5 rounded-full bg-(--el)" />
                {element.label}
              </li>
              <li className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800 py-1.5 pr-3 pl-2.5">
                <PathGlyph path={character.path} className="size-4 flex-none" />
                {path.label}
              </li>
              <li
                className={`inline-flex items-center rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 ${
                  character.rarity === 5 ? "text-amber-300" : "text-violet-300"
                }`}
              >
                <Stars count={character.rarity} size={16} />
              </li>
              {character.energy !== null && (
                <li
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5"
                  title="Energía necesaria para la definitiva"
                >
                  <span className="text-slate-300">Energía de definitiva</span>
                  <span className="font-mono font-medium">{character.energy}</span>
                </li>
              )}
            </ul>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="stats-heading">
          <h2 id="stats-heading" className="font-display text-2xl font-semibold">
            Estadísticas base
          </h2>
          <div className="mt-4">
            <CharacterStats promotions={character.promotions} elementColor={element.color} />
          </div>
        </section>

        <section className="mt-10" aria-labelledby="relics-heading">
          <h2 id="relics-heading" className="font-display text-2xl font-semibold">
            Reliquias recomendadas
          </h2>
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-800/50 p-5">
            <p className="text-slate-200">
              Todavía no hay builds recomendadas para este personaje.
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Las recomendaciones de reliquias llegarán con las builds óptimas.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

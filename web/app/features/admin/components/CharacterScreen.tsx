import type { ReactNode } from "react";
import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { FOCUS_RING } from "../../../core/utils/ui";
import type { PanelCharacter } from "../interfaces/content-status.interface";
import { ADMIN_ROUTES } from "../utils/admin-routes";
import { nextPending, type CharacterSection } from "../utils/character-section";
import { characterDetail } from "../utils/content-status.labels";
import { CharacterFace } from "./CharacterFace";
import { PANEL_BUTTON, PUBLISH_BAR_SPACE } from "./panel-ui";
import { GuardedLink } from "../../../core/components/UnsavedChanges";

const TABS: readonly { section: CharacterSection; label: string }[] = [
  { section: "build", label: "Build" },
  { section: "resumen", label: "Resumen" },
];

const TAB = `flex min-h-12 items-center gap-[9px] border-b-2 px-4 font-semibold max-[481px]:flex-1 max-[481px]:flex-col max-[481px]:items-start max-[481px]:justify-center max-[481px]:gap-0 max-[481px]:px-2 max-[481px]:py-1.5 max-[481px]:leading-[1.3] ${FOCUS_RING}`;

interface CharacterScreenProps {
  character: PanelCharacter;
  /** Todos, en el orden de "Contenido", para saltar al siguiente que falta. */
  characters: readonly PanelCharacter[];
  section: CharacterSection;
  /** Deja sitio abajo cuando el contenido trae la barra de publicación. */
  hasPublishBar: boolean;
  children: ReactNode;
}

/** Cabecera y pestañas de un personaje; `children` es el contenido de la sección elegida. */
export function CharacterScreen({
  character,
  characters,
  section,
  hasPublishBar,
  children,
}: CharacterScreenProps) {
  const next = nextPending(characters, character.id, section);
  // El nombre accesible empieza por el texto visible y suma elemento y vía del destino.
  const nextName = next ? `Siguiente sin ${section}: ${characterDetail(next)}` : "";
  const published = { build: character.hasBuild, resumen: character.hasSummary };

  return (
    <main
      className={`mx-auto w-full max-w-[1240px] px-4 pt-7 ${hasPublishBar ? PUBLISH_BAR_SPACE : "pb-12"}`}
    >
      <GuardedLink
        href={ADMIN_ROUTES.home}
        className={`inline-flex min-h-11 items-center text-mute underline underline-offset-3 hover:text-ivory ${FOCUS_RING}`}
      >
        Volver a Contenido
      </GuardedLink>

      <header className={`${PAGE_HEADER_CLASS} mb-[26px] pb-[22px]!`}>
        <div className="flex min-w-0 items-center gap-[18px]">
          <CharacterFace character={character} className="size-[84px]" sizes="84px" />
          <div className="min-w-0">
            <h1 className="font-display text-[clamp(1.75rem,4vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em] text-balance wrap-anywhere max-[341px]:text-2xl">
              {character.name}
            </h1>
            <p className="mt-2 text-mute">
              {character.elementLabel}, {character.pathLabel}
            </p>
          </div>
        </div>
        {next && (
          <GuardedLink
            href={ADMIN_ROUTES.character(next.id, section)}
            prefetch={false}
            aria-label={nextName}
            title={nextName}
            className={`${PANEL_BUTTON} max-w-full text-center wrap-anywhere max-[701px]:py-2 max-[701px]:whitespace-normal`}
          >
            Siguiente sin {section}: {next.name}
          </GuardedLink>
        )}
      </header>

      <nav aria-label="Contenido del personaje" className="mb-7 flex gap-1 border-b border-line">
        {TABS.map((tab) => {
          const current = tab.section === section;
          return (
            <GuardedLink
              key={tab.section}
              href={ADMIN_ROUTES.character(character.id, tab.section)}
              prefetch={false}
              aria-current={current ? "page" : undefined}
              className={`${TAB} ${
                current ? "border-brass text-ivory" : "border-transparent text-mute hover:text-ivory"
              }`}
            >
              {tab.label}{" "}
              <span className="text-sm text-mute">
                {published[tab.section] ? "publicado" : "sin publicar"}
              </span>
            </GuardedLink>
          );
        })}
      </nav>

      {children}
    </main>
  );
}

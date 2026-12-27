import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import type { ContentFilters, ContentStatus } from "../interfaces/content-status.interface";
import { emptyMessage } from "../utils/content-status.labels";
import { CharacterGrid } from "./CharacterGrid";
import { TierModeSummary } from "./TierModeSummary";

const SECTION_TITLE = "font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em]";

interface ContentOverviewProps {
  status: ContentStatus;
  initialFilters: ContentFilters;
}

/** Pantalla "Contenido": estado de las tier lists y lista de personajes. */
export function ContentOverview({ status, initialFilters }: ContentOverviewProps) {
  return (
    <main className="mx-auto w-full max-w-[1240px] px-4 pt-7 pb-12">
      {/* El decorado es el de PageHeader, con el título más contenido del panel. */}
      <header className={`${PAGE_HEADER_CLASS} mb-[26px] pb-[22px]!`}>
        <div>
          <h1 className="font-display text-[clamp(1.75rem,4vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em]">
            Contenido
          </h1>
          <p className="mt-2 max-w-[60ch] text-mute">
            Lo que publicas aquí se ve en la web al instante.
          </p>
        </div>
      </header>

      <section aria-labelledby="titulo-tiers" className="mb-11">
        <h2 id="titulo-tiers" className={`${SECTION_TITLE} mb-3.5`}>
          Tier lists
        </h2>
        <TierModeSummary tiers={status.tiers} />
      </section>

      <section aria-labelledby="titulo-personajes">
        <h2 id="titulo-personajes" className={SECTION_TITLE}>
          Personajes
        </h2>
        {status.characters.length > 0 ? (
          <>
            <p className="mt-1.5 text-[15px] text-mute">
              Las marcas B y R muestran si tiene build y resumen. El retrato toma color al publicar
              el primero.
            </p>
            <CharacterGrid characters={status.characters} initialFilters={initialFilters} />
          </>
        ) : (
          <p className="mt-4 border border-dashed border-line-strong px-5 py-7 text-center text-mute">
            {emptyMessage(0, "")}
          </p>
        )}
      </section>
    </main>
  );
}

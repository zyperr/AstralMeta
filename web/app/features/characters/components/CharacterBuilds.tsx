import type { ElementId } from "../../../core/utils/game.meta";
import type {
  BuildSet,
  CharacterBuilds as CharacterBuildsModel,
} from "../interfaces/character.interface";
import { basisLine, splitPrimaryBuild } from "../utils/character.builds";
import { H3, LABEL, LightConeCard, SetCard } from "./BuildCards";
import { BuildLoadout } from "./BuildLoadout";

interface CharacterBuildsProps {
  builds: CharacterBuildsModel;
  characterName: string;
  characterElement: ElementId;
}

function SetList({
  title,
  sets,
  characterName,
  characterElement,
}: {
  title: string;
  sets: BuildSet[];
  characterName: string;
  characterElement: ElementId;
}) {
  if (sets.length === 0) return null;
  return (
    <div>
      <h4 className={LABEL}>{title}</h4>
      <ol className="mt-3 grid gap-4 lg:grid-cols-2">
        {sets.map((set) => (
          <SetCard
            key={set.id}
            set={set}
            characterName={characterName}
            characterElement={characterElement}
          />
        ))}
      </ol>
    </div>
  );
}

/** Builds recomendadas: build principal con sus piezas y, debajo, las alternativas. */
export function CharacterBuilds({ builds, characterName, characterElement }: CharacterBuildsProps) {
  const basis = basisLine(builds);
  const { primary, alternatives } = splitPrimaryBuild(builds);
  const hasAlternatives =
    alternatives.lightCones.length + alternatives.relicSets.length + alternatives.planars.length > 0;

  return (
    <div className="flex flex-col gap-8">
      {basis && <p className="text-sm text-mute">{basis}</p>}

      <BuildLoadout
        lightCone={primary.lightCone}
        relicSet={primary.relicSet}
        planar={primary.planar}
        mainStats={builds.mainStats}
        characterName={characterName}
        characterElement={characterElement}
      />

      {hasAlternatives && (
        <div className="flex flex-col gap-6">
          <h3 className={H3}>Alternativas</h3>

          {alternatives.lightCones.length > 0 && (
            <div>
              <h4 className={LABEL}>Conos de luz</h4>
              <ol className="mt-3 grid gap-4 sm:grid-cols-2">
                {alternatives.lightCones.map((cone) => (
                  <LightConeCard key={cone.id} cone={cone} />
                ))}
              </ol>
            </div>
          )}

          <SetList
            title="Sets de reliquias"
            sets={alternatives.relicSets}
            characterName={characterName}
            characterElement={characterElement}
          />
          <SetList
            title="Ornamentos planetarios"
            sets={alternatives.planars}
            characterName={characterName}
            characterElement={characterElement}
          />
        </div>
      )}
    </div>
  );
}

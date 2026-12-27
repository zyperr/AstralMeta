"use client";

import { useId, useState, type ReactNode } from "react";
import { SegmentedControl, type SegmentedOption } from "../../../core/components/SegmentedControl";
import type { TeamGroupId } from "../interfaces/character-teams.interface";
import { GROUP_DESCRIPTION, GROUP_LABEL } from "../utils/character.teams";

interface TeamGroupSwitcherProps {
  characterName: string;
  groups: { id: TeamGroupId; hasData: boolean }[];
  initial: TeamGroupId;
  /** Contenido de cada grupo, ya armado en el servidor. */
  panels: Record<TeamGroupId, ReactNode>;
}

/** Único componente cliente de la sección: elige el grupo de eidolones del equipo. */
export function TeamGroupSwitcher({ characterName, groups, initial, panels }: TeamGroupSwitcherProps) {
  const [selected, setSelected] = useState<TeamGroupId>(initial);
  const panelId = useId();

  const options: SegmentedOption<TeamGroupId>[] = groups.map((group) => ({
    value: group.id,
    name: group.hasData ? GROUP_LABEL[group.id] : `${GROUP_LABEL[group.id]}, sin datos`,
    muted: !group.hasData,
    text: (
      <span className="flex flex-col items-center">
        <span>{GROUP_LABEL[group.id]}</span>
        {!group.hasData && <span className="text-xs font-normal">sin datos</span>}
      </span>
    ),
  }));

  return (
    <div>
      <p className="text-sm font-semibold text-ivory">
        Eidolones del equipo
      </p>
      <p className="mt-1 max-w-prose text-sm text-mute">
        Se refiere a todo el equipo, no a {characterName}: cada grupo reúne los equipos según los
        eidolones de sus personajes 5★ de edición limitada.
      </p>
      <SegmentedControl
        label="Eidolones del equipo"
        value={selected}
        options={options}
        onChange={setSelected}
        controls={panelId}
        className="mt-3 grid w-full max-w-md grid-cols-3"
      />
      <p aria-live="polite" className="mt-2 max-w-prose text-sm text-soft">
        <span className="font-semibold text-ivory">{GROUP_LABEL[selected]}:</span>{" "}
        {GROUP_DESCRIPTION[selected]}
      </p>
      <div id={panelId} className="mt-6">
        {panels[selected]}
      </div>
    </div>
  );
}

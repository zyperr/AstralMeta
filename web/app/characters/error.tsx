"use client";

import { RouteError } from "../core/components/RouteError";

export default function CharactersError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="No se pudieron cargar los personajes" reset={reset} />;
}

"use client";

import { RouteError } from "../core/components/RouteError";

export default function MaterialsError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="No se pudieron cargar los materiales" reset={reset} />;
}

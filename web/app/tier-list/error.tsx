"use client";

import { RouteError } from "../core/components/RouteError";

export default function TierListError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="No se pudo cargar la tier list" reset={reset} />;
}

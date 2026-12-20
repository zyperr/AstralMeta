"use client";

import { RouteError } from "../core/components/RouteError";

export default function CalculatorError({ reset }: { error: Error; reset: () => void }) {
  return <RouteError title="No se pudo cargar la calculadora de materiales" reset={reset} />;
}

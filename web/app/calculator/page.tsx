import type { Metadata } from "next";
import { SkyOrbits } from "../core/components/SkyOrbits";
import { PageHeader } from "../core/components/filters/PageHeader";
import { TeamCalculator } from "../features/calculator/components/TeamCalculator";
import { getCalculatorCatalog } from "../features/calculator/services/calculator.service";
import { ROUTES } from "../core/utils/routes";

export const metadata: Metadata = {
  title: "Calculadora de materiales",
  description:
    "Calcula los materiales de ascensión, nivel, habilidades y rastros para un equipo de hasta 4 personajes y expórtalos agrupados por dominio.",
  alternates: { canonical: ROUTES.calculator },
};

export default async function CalculatorPage() {
  const { characters, expTable, itemSources } = await getCalculatorCatalog();

  return (
    <div className="relative isolate min-h-screen overflow-x-clip text-[15px] leading-normal">
      <SkyOrbits />
      <main className="mx-auto max-w-[1480px] px-4 py-8 md:px-6 md:py-10">
        <PageHeader
          title="Calculadora de materiales"
          description="Elige hasta 4 personajes, ajusta sus niveles y rastros, suma los materiales sin duplicar y exporta qué dominios farmear esta semana."
        />
        <TeamCalculator
          characters={characters}
          expTable={expTable}
          itemSources={itemSources}
        />
      </main>
    </div>
  );
}

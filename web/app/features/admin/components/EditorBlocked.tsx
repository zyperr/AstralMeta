import type { CharacterSection } from "../utils/character-section";

const COPY: Record<CharacterSection, { title: string; whole: string }> = {
  build: { title: "No se puede editar esta build", whole: "toda la build" },
  resumen: { title: "No se puede editar este resumen", whole: "todo el resumen" },
};

interface EditorBlockedProps {
  section: CharacterSection;
  reasons: readonly string[];
}

/** Sustituye al editor cuando lo guardado tiene algo que no puede representar (R21). */
export function EditorBlocked({ section, reasons }: EditorBlockedProps) {
  const { title, whole } = COPY[section];
  return (
    <section
      aria-labelledby="titulo-bloqueado"
      className="border border-dashed border-line-strong px-5 py-6"
    >
      <h2
        id="titulo-bloqueado"
        className="font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em]"
      >
        {title}
      </h2>
      <p className="mt-3 max-w-[60ch] text-soft">
        Publicar reemplaza {whole} y borraría datos que este editor no reconoce. Para no perderlos,
        la edición está bloqueada.
      </p>
      <ul className="mt-4 list-disc pl-5 text-mute">
        {reasons.map((reason) => (
          <li key={reason} className="wrap-anywhere">
            {reason}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Sustituye al editor cuando el resumen guardado tiene algo que no puede representar (R21). */
export function SummaryBlocked({ reasons }: { reasons: readonly string[] }) {
  return (
    <section
      aria-labelledby="titulo-bloqueado"
      className="border border-dashed border-line-strong px-5 py-6"
    >
      <h2
        id="titulo-bloqueado"
        className="font-display text-[1.35rem] leading-[1.1] font-semibold tracking-[-0.02em]"
      >
        No se puede editar este resumen
      </h2>
      <p className="mt-3 max-w-[60ch] text-soft">
        Publicar reemplaza todo el resumen y borraría datos que este editor no reconoce. Para no
        perderlos, la edición está bloqueada.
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

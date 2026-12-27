import "../styles/panel.css";

/** La tier list trae datos que el editor no puede representar: no se puede publicar (R21). */
export function TierProblems({ problems }: { problems: readonly string[] }) {
  return (
    <section
      aria-labelledby="titulo-problemas"
      className="flex items-start gap-3 border border-(--admin-error) bg-hull px-4 py-5"
    >
      <svg
        viewBox="0 0 18 18"
        aria-hidden="true"
        strokeLinecap="round"
        className="mt-0.5 size-[22px] shrink-0 fill-none stroke-(--admin-error) stroke-[1.8]"
      >
        <path d="M9 2v8M9 14.5v.5" />
      </svg>
      <div className="min-w-0 wrap-anywhere">
        <h2 id="titulo-problemas" className="font-display text-[1.35rem] leading-[1.2] font-semibold tracking-[-0.02em]">
          <span className="sr-only">Error: </span>
          Esta tier list tiene datos que el editor no puede mostrar
        </h2>
        <p className="mt-2 text-soft">La publicación está bloqueada para no borrarlos.</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-soft">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

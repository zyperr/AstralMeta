/*
 * T5 lo reemplaza por el editor de builds. La página carga su contenido con
 * loadEditableContent({ kind: "builds", characterId }) y le pone key={`${id}-build`}.
 */
export function BuildSection() {
  return (
    <p className="border border-dashed border-line-strong px-5 py-7 text-center text-mute">
      El editor de builds todavía no está disponible.
    </p>
  );
}

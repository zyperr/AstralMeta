import { PAGE_HEADER_CLASS } from "../../../core/components/filters/PageHeader";
import { MODE_META, MODE_ORDER, type TierModeId } from "../../../core/utils/tier-modes";
import { FOCUS_RING } from "../../../core/utils/ui";
import { ADMIN_ROUTES } from "../utils/admin-routes";
import { GuardedLink } from "../../../core/components/UnsavedChanges";

const MODE_LINK = `inline-flex min-h-11 max-w-full items-center justify-center rounded-xs border px-4 text-center transition-colors motion-reduce:transition-none ${FOCUS_RING}`;

/** Encabezado del editor de tier list, con la navegación entre modos. */
export function TierEditorHeader({ mode }: { mode: TierModeId }) {
  return (
    <header className={`${PAGE_HEADER_CLASS} mb-[26px] pb-[22px]!`}>
      <div>
        <h1 className="font-display text-[clamp(1.75rem,4vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.02em]">
          Tier list
        </h1>
        <p className="mt-2 max-w-[60ch] text-mute">
          Elige un tier y toca personajes para agregarlos. Toca uno ya ubicado para moverlo.
        </p>
      </div>
      <nav aria-label="Modo de juego" className="flex flex-wrap gap-2">
        {MODE_ORDER.map((id) => (
          <GuardedLink
            key={id}
            href={ADMIN_ROUTES.tierList(id)}
            prefetch={false}
            aria-current={id === mode ? "page" : undefined}
            className={`${MODE_LINK} ${
              id === mode
                ? "border-ivory bg-ivory font-semibold text-void"
                : "border-line-strong text-ivory hover:border-brass hover:bg-hull-2"
            }`}
          >
            {MODE_META[id].label}
          </GuardedLink>
        ))}
      </nav>
    </header>
  );
}

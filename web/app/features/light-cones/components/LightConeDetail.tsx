import {
  Fragment,
  useId,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import { PathGlyph } from "../../../core/components/PathGlyph";
import { Stars } from "../../../core/components/Stars";
import { PATHS, RARITY_STYLE } from "../../../core/utils/game.meta";
import { FOCUS_RING } from "../../../core/utils/ui";
import type {
  LightCone,
  LightConePassive,
  Superimposition,
} from "../interfaces/light-cone.interface";
import { SOURCE_LABEL, STAT_CAP, initials } from "../utils/light-cone.utils";
import { LightConeArt } from "./LightConeArt";

const LEVELS: Superimposition[] = [1, 2, 3, 4, 5];

const SECTION = "border-t border-line px-[22px] py-[18px]";
const SECTION_TITLE = "text-[13px] font-medium text-mute";
const TRACK = "block h-1 bg-white/8";

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Reemplaza los marcadores {n} por el valor de la superposición y resalta los términos clave. */
function renderPassive(
  passive: LightConePassive,
  level: Superimposition,
): ReactNode[] {
  const keywordRe = passive.keywords?.length
    ? new RegExp(`(${passive.keywords.map(escapeRe).join("|")})`)
    : null;

  return passive.template.split(/(\{\d+\})/).map((part, i) => {
    const marker = part.match(/^\{(\d+)\}$/);
    if (marker) {
      const value = passive.values[Number(marker[1])]?.[level - 1] ?? "";
      // La clave incluye el nivel para que el valor se vuelva a montar y anime al cambiar.
      return (
        <b
          key={`${i}-${level}`}
          className="lc-val font-display text-[0.95em] font-semibold text-brass"
        >
          {value}
        </b>
      );
    }
    if (!keywordRe) return part;
    return (
      <Fragment key={i}>
        {part.split(keywordRe).map((chunk, j) =>
          j % 2 === 1 ? (
            <span key={j} className="font-semibold text-(--path)">
              {chunk}
            </span>
          ) : (
            chunk
          ),
        )}
      </Fragment>
    );
  });
}

interface LightConeDetailProps {
  cone: LightCone;
  level: Superimposition;
  onLevelChange: (level: Superimposition) => void;
  /** Si se pasa, se muestra un botón para cerrar (hoja inferior en móvil). */
  onClose?: () => void;
  closeRef?: Ref<HTMLButtonElement>;
}

export function LightConeDetail({
  cone,
  level,
  onLevelChange,
  onClose,
  closeRef,
}: LightConeDetailProps) {
  const path = PATHS[cone.path];
  const rarity = RARITY_STYLE[cone.rarity];
  const groupName = useId();
  const stats = [
    { key: "hp", label: "HP", value: cone.stats.hp, cap: STAT_CAP.hp },
    { key: "atk", label: "ATK", value: cone.stats.atk, cap: STAT_CAP.atk },
    { key: "def", label: "DEF", value: cone.stats.def, cap: STAT_CAP.def },
  ];

  return (
    <article
      className="relative block"
      style={{ "--path": path.color } as CSSProperties}
      aria-label={`Detalle de ${cone.name}`}
    >
      <span
        aria-hidden="true"
        className="chamfer absolute inset-0 block bg-line-strong"
      />
      <div className="chamfer relative m-px block overflow-hidden bg-[linear-gradient(180deg,var(--color-hull-2),var(--color-hull)_320px)]">
        <div className="relative aspect-[16/11] overflow-hidden after:absolute after:inset-0 after:bg-linear-to-t after:from-hull-2 after:from-[6%] after:to-transparent after:to-[72%]">
          <LightConeArt cone={cone} className="absolute inset-0 block size-full object-cover" />
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              ref={closeRef}
              aria-label="Cerrar detalle"
              className={`absolute top-3 right-4 z-20 grid size-[38px] cursor-pointer place-items-center border border-line-strong bg-void/70 ${FOCUS_RING}`}
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-[18px] fill-none stroke-ivory stroke-[1.8]"
                strokeLinecap="round"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
          <div className="absolute inset-x-0 bottom-0 z-10 px-[22px] pb-3.5">
            <Stars count={cone.rarity} size={16} className={`mb-1.5 ${rarity.star}`} />
            <h2 className="font-display text-[22px] leading-[1.18] font-semibold tracking-[-0.01em]">
              {cone.name}
            </h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] text-soft">
              <span className="inline-flex items-center gap-1.5 font-semibold text-(--path)">
                <PathGlyph path={cone.path} className="size-4" />
                {path.label}
              </span>
              {cone.source && (
                <span className="border border-line-strong px-2 py-px">
                  {SOURCE_LABEL[cone.source]}
                </span>
              )}
              {cone.signatureOf && (
                <span className="text-mute">Firma de {cone.signatureOf}</span>
              )}
            </p>
          </div>
        </div>

        <div className={SECTION}>
          <h3 className={SECTION_TITLE}>Estadísticas base a nivel 80</h3>
          <ul className="mt-4 grid gap-3.5">
            {stats.map((s) => (
              <li key={s.key} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
                <span className="text-[13px] text-mute">{s.label}</span>
                <span className="font-display text-[15px] font-semibold">{s.value}</span>
                <span aria-hidden="true" className={`col-span-full ${TRACK}`}>
                  <span
                    className="block h-full bg-linear-to-r from-[#b99a5a] to-brass"
                    style={{ width: `${Math.min(100, (s.value / s.cap) * 100)}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className={SECTION}>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className={SECTION_TITLE} id={`${groupName}-label`}>
              Superposición
            </h3>
            <span
              className="font-display text-lg font-bold text-brass"
              aria-live="polite"
            >
              S{level}
            </span>
          </div>
          <div
            className="mt-2.5 mb-3.5 -ml-0.5 flex gap-1.5"
            role="radiogroup"
            aria-labelledby={`${groupName}-label`}
          >
            {LEVELS.map((n) => (
              <label
                key={n}
                data-on={n <= level}
                className="group/pip relative grid size-[42px] cursor-pointer place-items-center has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-brass"
              >
                <input
                  type="radio"
                  name={groupName}
                  value={n}
                  checked={level === n}
                  onChange={() => onLevelChange(n)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-2 rotate-45 border border-line-strong transition group-hover/pip:border-brass group-data-[on=true]/pip:border-brass group-data-[on=true]/pip:bg-brass group-has-[input:checked]/pip:shadow-[0_0_0_3px_rgba(232,210,160,0.26),0_0_14px_rgba(232,210,160,0.4)]"
                />
                <span className="relative font-display text-[13px] font-semibold text-mute group-data-[on=true]/pip:text-void">
                  <span className="sr-only">Superposición </span>
                  {n}
                </span>
              </label>
            ))}
          </div>
          <h4 className="font-display text-[15px] font-semibold text-brass">
            {cone.passive.name}
          </h4>
          <p className="mt-1.5 max-w-[62ch] text-[14.5px] leading-[1.65] text-soft">
            {renderPassive(cone.passive, level)}
          </p>
        </div>

        {cone.carriers.length > 0 && (
          <div className={SECTION}>
            <h3 className={SECTION_TITLE}>Mejores portadores</h3>
            <ul className="mt-2.5 grid gap-1">
              {cone.carriers.map((c) => (
                <li
                  key={c.name}
                  data-bis={c.bis ? "true" : undefined}
                  className="group/c grid grid-cols-[36px_1fr_auto] items-center gap-3 py-[7px]"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-9 place-items-center rounded-full border border-line-strong bg-hull font-display text-xs font-semibold text-soft group-data-[bis=true]/c:border-gold group-data-[bis=true]/c:text-gold group-data-[bis=true]/c:shadow-[0_0_10px_rgba(246,196,83,0.28)]"
                  >
                    {initials(c.name)}
                  </span>
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-right text-[12.5px] text-mute group-data-[bis=true]/c:text-gold">
                    {c.note}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {cone.pickRate !== undefined && (
          <div className={SECTION}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className={SECTION_TITLE}>Tasa de uso en equipos</h3>
              <span className="font-display text-base font-semibold">
                {cone.pickRate.toFixed(1)}%
              </span>
            </div>
            <span aria-hidden="true" className={`mt-2.5 ${TRACK}`}>
              <span
                className="block h-full bg-linear-to-r from-[#b99a5a] to-brass"
                style={{ width: `${cone.pickRate}%` }}
              />
            </span>
          </div>
        )}
      </div>
    </article>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import {
  Fragment,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ROUTES } from "../../../core/utils/routes";
import { FOCUS_RING } from "../../../core/utils/ui";
import type {
  CharacterMaterialCosts,
  ExpTable,
  MaterialItem,
  MaterialStack,
} from "../interfaces/character.interface";
import {
  ascensionsForLevel,
  calculateMaterials,
  CREDIT_ITEM_ID,
  creditBreakdown,
  defaultPlan,
  MAX_CHARACTER_LEVEL,
  MIN_CHARACTER_LEVEL,
  normalizePlan,
  sortMaterials,
  type CharacterProgress,
  type CreditsBreakdown,
  type MaterialPlan,
  type MaterialsResult,
} from "../utils/character.materials";

interface CharacterMaterialsProps {
  costs: CharacterMaterialCosts;
  /** Tabla de EXP de nivel; null si no se pudo cargar. */
  expTable: ExpTable | null;
  characterName: string;
}

type TabKey = "total" | "progression" | "skills";

const TABS: { key: TabKey; label: string }[] = [
  { key: "total", label: "Total" },
  { key: "progression", label: "Ascensión y nivel" },
  { key: "skills", label: "Habilidades y rastros" },
];

const EMPTY_MESSAGE = "No necesitas materiales para este rango.";
const NO_EXP_MESSAGE =
  "No se pudo cargar la tabla de EXP: el total no incluye los libros de experiencia.";

// Foco hacia adentro: el contenedor con scroll horizontal recortaría el anillo exterior.
const TAB_FOCUS =
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brass";

const SELECT_CLASS = `select-arrow min-h-11 w-full cursor-pointer appearance-none rounded-xs border border-line bg-void py-0 pr-8 pl-3 text-ivory ${FOCUS_RING}`;

const RARITY_TEXT: Record<number, string> = {
  5: "text-gold",
  4: "text-amethyst",
  3: "text-azure",
};

const numberFormat = new Intl.NumberFormat("es-ES");
const formatNumber = (value: number) => numberFormat.format(value);

const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);

const itemName = (items: Record<number, MaterialItem>, id: number) =>
  items[id]?.name ?? `Objeto ${id}`;

interface FieldProps {
  label: string;
  /** Texto solo para lectores de pantalla que antecede a la etiqueta visible. */
  srPrefix?: string;
  value: number;
  options: { value: number; label: string }[];
  onChange: (value: number) => void;
}

function Field({ label, srPrefix, value, options, onChange }: FieldProps) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1 block text-xs text-mute">
        {srPrefix && <span className="sr-only">{srPrefix} </span>}
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={SELECT_CLASS}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

interface ProgressFieldsProps {
  legend: string;
  progress: CharacterProgress;
  /** Nivel mínimo ofrecido (el objetivo no baja del actual). */
  minLevel: number;
  /** Ascensión mínima ofrecida. */
  minAscension: number;
  onLevel: (level: number) => void;
  onAscension: (ascension: number) => void;
}

function ProgressFields({
  legend,
  progress,
  minLevel,
  minAscension,
  onLevel,
  onAscension,
}: ProgressFieldsProps) {
  const levelOptions = range(minLevel, MAX_CHARACTER_LEVEL).map((level) => ({
    value: level,
    label: String(level),
  }));
  const ascensionOptions = ascensionsForLevel(progress.level)
    .filter((ascension) => ascension >= minAscension)
    .map((ascension) => ({ value: ascension, label: `A${ascension}` }));

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-body text-sm font-semibold text-brass">{legend}</legend>
      <div className="flex gap-3">
        <Field label="Nivel" value={progress.level} options={levelOptions} onChange={onLevel} />
        <Field
          label="Ascensión"
          value={progress.ascension}
          options={ascensionOptions}
          onChange={onAscension}
        />
      </div>
    </fieldset>
  );
}

function MaterialCard({
  stack,
  items,
}: {
  stack: MaterialStack;
  items: Record<number, MaterialItem>;
}) {
  const info: MaterialItem | undefined = items[stack.itemId];
  const rarity = info?.rarity;

  return (
    <li className="relative [--cut:10px]">
      <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
      <div className="chamfer relative m-px flex h-[calc(100%-2px)] items-center gap-3 bg-hull p-2.5">
        <div className="relative size-12 flex-none overflow-hidden rounded-xs border border-line bg-void/60">
          {info?.icon && (
            <Image
              src={info.icon}
              alt=""
              width={48}
              height={48}
              sizes="48px"
              className="size-full object-contain"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug text-soft">
            {stack.itemId === CREDIT_ITEM_ID ? (
              itemName(items, stack.itemId)
            ) : (
              <Link
                href={ROUTES.material(stack.itemId)}
                className={`underline decoration-line-strong underline-offset-4 hover:text-ivory hover:decoration-brass ${FOCUS_RING}`}
              >
                {itemName(items, stack.itemId)}
              </Link>
            )}
          </p>
          <div className="mt-0.5 flex items-baseline justify-between gap-2">
            {rarity !== undefined ? (
              <span className={`font-mono text-xs ${RARITY_TEXT[rarity] ?? "text-mute"}`}>
                <span aria-hidden="true">★{rarity}</span>
                <span className="sr-only">Rareza {rarity}</span>
              </span>
            ) : (
              <span />
            )}
            <span className="font-mono text-base font-medium text-ivory">
              <span aria-hidden="true">×</span>
              <span className="sr-only">Cantidad </span>
              {stack.quantity.toLocaleString("es-ES")}
            </span>
          </div>
        </div>
      </div>
    </li>
  );
}

function MaterialGrid({
  stacks,
  items,
}: {
  stacks: MaterialStack[];
  items: Record<number, MaterialItem>;
}) {
  const sorted = sortMaterials(stacks, items);
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {sorted.map((stack) => (
        <MaterialCard key={stack.itemId} stack={stack} items={items} />
      ))}
    </ul>
  );
}

function Num({ value }: { value: number }) {
  return <span className="font-mono font-medium text-ivory">{formatNumber(value)}</span>;
}

/**
 * "Créditos: total (ascensión X + nivel Y + habilidades Z + rastros W)". Omite los sumandos en 0 y el
 * paréntesis si queda uno solo, salvo con `alwaysShowParts`, que lo muestra también con un solo
 * sumando (así se ve de qué está hecho el total). No muestra nada si el total es 0.
 */
function CreditsLine({
  breakdown,
  alwaysShowParts = false,
}: {
  breakdown: ReturnType<typeof creditBreakdown>;
  alwaysShowParts?: boolean;
}) {
  if (breakdown.total <= 0) return null;
  return (
    <>
      Créditos: <Num value={breakdown.total} />
      {(breakdown.parts.length > 1 || (alwaysShowParts && breakdown.parts.length > 0)) && (
        <>
          {" ("}
          {breakdown.parts.map((part, index) => (
            <Fragment key={part.label}>
              {index > 0 && " + "}
              {part.label} <Num value={part.value} />
            </Fragment>
          ))}
          {")"}
        </>
      )}
    </>
  );
}

/**
 * Resumen sobre la grilla: EXP necesaria (si hay), una línea de créditos que decide quien lo usa
 * y los libros equivalentes. No muestra nada si no tiene qué decir.
 */
function ExpSummary({
  exp,
  credits,
  items,
}: {
  exp: MaterialsResult["exp"];
  credits: ReactNode;
  items: Record<number, MaterialItem>;
}) {
  const showExp = exp !== null && exp.total > 0;
  if (!showExp && !credits) return null;

  return (
    <div className="mb-4">
      {showExp && (
        <p className="text-soft">
          EXP necesaria: <Num value={exp.total} />
        </p>
      )}
      {credits && <p className="mt-1 text-soft first:mt-0">{credits}</p>}
      {showExp && exp.books.length > 0 && (
        <p className="mt-1 text-sm text-mute">
          Equivale a{" "}
          {exp.books
            .map(
              (book) =>
                `${formatNumber(book.quantity)} × ${itemName(items, book.itemId)}`,
            )
            .join(", ")}
          .
        </p>
      )}
    </div>
  );
}

export function CharacterMaterials({ costs, expTable, characterName }: CharacterMaterialsProps) {
  const baseId = useId();
  const [rawPlan, setRawPlan] = useState<MaterialPlan>(() => defaultPlan(costs));
  const [activeTab, setActiveTab] = useState<TabKey>("total");
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const result = useMemo(
    () => calculateMaterials(costs, expTable, rawPlan),
    [costs, expTable, rawPlan],
  );
  const plan = result.plan;

  /** Aplica un cambio sobre el plan ya normalizado y guarda el resultado normalizado. */
  const update = (change: (plan: MaterialPlan) => MaterialPlan) =>
    setRawPlan(normalizePlan(change(plan), costs));

  const setProgress = (side: "current" | "target", patch: Partial<CharacterProgress>) =>
    update((p) => ({ ...p, [side]: { ...p[side], ...patch } }));

  const setSkill = (side: "current" | "target", anchor: string, level: number) =>
    update((p) => ({
      ...p,
      [side]: { ...p[side], skills: { ...p[side].skills, [anchor]: level } },
    }));

  const activeIndex = TABS.findIndex((tab) => tab.key === activeTab);
  const panelId = `${baseId}-panel`;
  const tabId = (index: number) => `${baseId}-tab-${index}`;
  const traceId = `${baseId}-traces`;
  const traceHintId = `${baseId}-traces-hint`;

  const selectTab = (index: number) => {
    setActiveTab(TABS[index].key);
    tabRefs.current[index]?.focus();
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = TABS.length - 1;
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = activeIndex === last ? 0 : activeIndex + 1;
        break;
      case "ArrowLeft":
        next = activeIndex === 0 ? last : activeIndex - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = last;
        break;
      default:
        return;
    }
    event.preventDefault();
    selectTab(next);
  };

  const { items } = result;

  const { exp, credits } = result;
  const stacks =
    activeTab === "total"
      ? result.total
      : activeTab === "progression"
        ? result.groups.ascensionAndLevel
        : result.groups.skills;

  // La línea de créditos suma lo mismo que la tarjeta Crédito de la grilla de la pestaña activa.
  const creditParts: readonly (keyof CreditsBreakdown)[] =
    activeTab === "total"
      ? ["ascension", "level", "skills", "traces"]
      : activeTab === "progression"
        ? ["ascension", "level"]
        : ["skills", "traces"];
  const creditsBreakdown = creditBreakdown(credits, creditParts);
  const isSkillsTab = activeTab === "skills";
  // ExpSummary decide por `!credits`: sin créditos pasamos null, no un elemento vacío.
  const creditsLine: ReactNode =
    creditsBreakdown.total > 0 ? (
      <CreditsLine breakdown={creditsBreakdown} alwaysShowParts={isSkillsTab} />
    ) : null;

  const panel = (
    <>
      {isSkillsTab ? (
        creditsLine && <p className="mb-4 text-soft">{creditsLine}</p>
      ) : (
        <ExpSummary exp={exp} credits={creditsLine} items={items} />
      )}
      {stacks.length > 0 ? (
        <MaterialGrid stacks={stacks} items={items} />
      ) : (
        <p className="text-soft">{EMPTY_MESSAGE}</p>
      )}
    </>
  );

  return (
    <div>
      <div className="relative [--cut:14px]">
        <span aria-hidden="true" className="chamfer absolute inset-0 block bg-line-strong" />
        <div className="chamfer relative m-px bg-hull p-4 sm:p-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <ProgressFields
              legend="Actual"
              progress={plan.current}
              minLevel={MIN_CHARACTER_LEVEL}
              minAscension={0}
              onLevel={(level) => setProgress("current", { level })}
              onAscension={(ascension) => setProgress("current", { ascension })}
            />
            <ProgressFields
              legend="Objetivo"
              progress={plan.target}
              minLevel={plan.current.level}
              minAscension={plan.current.ascension}
              onLevel={(level) => setProgress("target", { level })}
              onAscension={(ascension) => setProgress("target", { ascension })}
            />
          </div>

          {costs.skills.length > 0 && (
            <fieldset className="mt-6 min-w-0">
              <legend className="mb-2 font-body text-sm font-semibold text-brass">
                Niveles de habilidad
              </legend>
              <ul className="flex flex-col gap-3">
                {costs.skills.map((skill) => {
                  const from = plan.current.skills[skill.anchor] ?? 1;
                  const to = plan.target.skills[skill.anchor] ?? from;
                  return (
                    <li
                      key={skill.anchor}
                      className="grid items-end gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]"
                    >
                      <p className="text-sm font-medium text-ivory sm:pb-3">{skill.label}</p>
                      <div className="flex gap-3 sm:col-span-2">
                        <Field
                          label="Desde"
                          srPrefix={`${skill.label}:`}
                          value={from}
                          options={range(1, skill.maxLevel).map((level) => ({
                            value: level,
                            label: String(level),
                          }))}
                          onChange={(level) => setSkill("current", skill.anchor, level)}
                        />
                        <Field
                          label="Hasta"
                          srPrefix={`${skill.label}:`}
                          value={to}
                          options={range(from, skill.maxLevel).map((level) => ({
                            value: level,
                            label: String(level),
                          }))}
                          onChange={(level) => setSkill("target", skill.anchor, level)}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          )}

          <div className="mt-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            {costs.traces.length > 0 ? (
              <div>
                <label
                  htmlFor={traceId}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-ivory"
                >
                  <input
                    id={traceId}
                    type="checkbox"
                    checked={plan.includeTraces}
                    aria-describedby={traceHintId}
                    onChange={(e) => update((p) => ({ ...p, includeTraces: e.target.checked }))}
                    className={`size-5 cursor-pointer accent-brass ${FOCUS_RING}`}
                  />
                  Incluir rastros
                </label>
                <p id={traceHintId} className="text-xs text-mute">
                  Suma todos los rastros mayores y menores.
                </p>
              </div>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => setRawPlan(defaultPlan(costs))}
              className={`inline-flex min-h-11 items-center rounded-xs border border-line px-4 text-sm font-medium text-ivory transition-colors hover:border-line-strong ${FOCUS_RING}`}
            >
              Restablecer
            </button>
          </div>
        </div>
      </div>

      <div
        role="status"
        className={
          result.warnings.length > 0
            ? "mt-4 border border-brass/40 bg-brass/5 p-3 text-sm text-soft"
            : "sr-only"
        }
      >
        {result.warnings.length > 0 && (
          <ul className="flex flex-col gap-1">
            {result.warnings.map((warning) => (
              <li key={warning.message}>
                <span className="font-semibold text-brass">Aviso:</span> {warning.message}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!expTable && (
        <p className="mt-4 border border-brass/40 bg-brass/5 p-3 text-sm text-soft">
          <span className="font-semibold text-brass">Aviso:</span> {NO_EXP_MESSAGE}
        </p>
      )}

      <div
        role="tablist"
        aria-label={`Materiales de ${characterName}`}
        className="mt-6 flex overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((tab, index) => {
          const selected = index === activeIndex;
          return (
            <button
              key={tab.key}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={tabId(index)}
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab.key)}
              onKeyDown={onTabKeyDown}
              className={`relative inline-flex min-h-11 flex-none items-center px-4 text-sm font-medium whitespace-nowrap transition-colors ${TAB_FOCUS} ${
                selected
                  ? "text-ivory after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brass"
                  : "text-mute hover:text-ivory"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={panelId} aria-labelledby={tabId(activeIndex)} className="mt-4">
        {panel}
      </div>
    </div>
  );
}

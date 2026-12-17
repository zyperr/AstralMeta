import { FOCUS_RING } from "../../utils/ui";

interface SortSelectProps<K extends string> {
  value: K;
  onChange: (value: K) => void;
  options: readonly { value: K; label: string }[];
  label?: string;
}

export function SortSelect<K extends string>({
  value,
  onChange,
  options,
  label = "Ordenar por",
}: SortSelectProps<K>) {
  return (
    <label className="inline-flex flex-none items-center gap-2 text-[13.5px] text-mute">
      {/* En móvil solo se ve el select; el texto sigue nombrándolo para lectores de pantalla. */}
      <span className="max-md:sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as K)}
        className={`select-arrow h-[34px] cursor-pointer appearance-none rounded-xs border border-line bg-hull py-0 pr-7 pl-3 text-[13.5px] text-ivory ${FOCUS_RING}`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

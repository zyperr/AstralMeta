import { FOCUS_RING } from "../../utils/ui";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Nombre accesible del campo. */
  label: string;
  placeholder: string;
  className?: string;
}

export function SearchInput({
  value,
  onChange,
  label,
  placeholder,
  className = "",
}: SearchInputProps) {
  return (
    <label className={`relative block w-full ${className}`.trim()}>
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        strokeLinecap="round"
        className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 fill-none stroke-mute stroke-[1.8]"
      >
        <circle cx="11" cy="11" r="6.5" />
        <path d="M16 16l4.5 4.5" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={`h-11 w-full rounded-xs border border-line bg-hull/85 pr-3.5 pl-[42px] text-sm text-ivory placeholder:text-mute hover:border-line-strong ${FOCUS_RING}`}
      />
    </label>
  );
}

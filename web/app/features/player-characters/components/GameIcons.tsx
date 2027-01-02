import type { ReactNode } from "react";

/** Íconos de Mis personajes y de la pestaña Juego. Decorativos: el texto de al lado dice lo mismo. */

interface IconProps {
  className?: string;
}

const BASE = "shrink-0 fill-none stroke-current";

function Icon({ className = "size-5", children, width = 2 }: IconProps & { children: ReactNode; width?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={`${BASE} ${className}`}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const SyncIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M20 8a8 8 0 0 0-14-2M4 4v4h4M4 16a8 8 0 0 0 14 2M20 20v-4h-4" />
  </Icon>
);

export const ClockIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 7v5l3 2" />
  </Icon>
);

export const LinkIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  </Icon>
);

export const UnlinkIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7M4 4l16 16" />
  </Icon>
);

export const PenIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 20l1-4L16 5l3 3L8 19z" />
  </Icon>
);

export const CopyIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="8" y="8" width="11" height="12" />
    <path d="M5 15V5h10" />
  </Icon>
);

export const MoreIcon = ({ className = "size-5" }: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={`shrink-0 fill-current ${className}`}>
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
);

export const TrashIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" />
  </Icon>
);

export const LockIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="11" width="14" height="9" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Icon>
);

export const CloseIcon = (p: IconProps) => (
  <Icon {...p} width={2.2}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);

export const ArrowIcon = ({ direction, className }: IconProps & { direction: "left" | "right" | "back" }) => (
  <Icon className={className} width={2.2}>
    <path d={direction === "right" ? "M9 6l6 6-6 6" : "M15 6l-6 6 6 6"} />
  </Icon>
);

export const TreeIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="5" r="2.4" />
    <circle cx="5.5" cy="18" r="2.4" />
    <circle cx="18.5" cy="18" r="2.4" />
    <path d="M12 7.5v4M12 11.5L6.5 16M12 11.5l5.5 4.5" />
  </Icon>
);

export const ConeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3l8 6-8 12L4 9z" />
    <path d="M4 9h16" />
  </Icon>
);

export const RelicIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 4h8l3 5-7 11L5 9z" />
  </Icon>
);

export const DiamondIcon = ({ className = "size-5" }: IconProps) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={`shrink-0 fill-current ${className}`}>
    <path d="M12 5l7 7-7 7-7-7z" />
  </svg>
);

export const ExternalIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5" />
  </Icon>
);

export const PlusIcon = (p: IconProps) => (
  <Icon {...p} width={2.4}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const MinusIcon = (p: IconProps) => (
  <Icon {...p} width={2.4}>
    <path d="M5 12h14" />
  </Icon>
);

import Image from "next/image";

interface MaterialIconProps {
  icon: string | null;
  name: string;
  /** Lado en px con que se pide la imagen; el tamaño en pantalla lo da `className` (p. ej. size-16). */
  size: number;
  className?: string;
}

/** Icono del material; sin URL se dibuja un marco vacío para no romper la cuadrícula. */
export function MaterialIcon({ icon, name, size, className = "" }: MaterialIconProps) {
  return (
    <span
      className={`relative grid flex-none place-items-center overflow-hidden bg-void/60 ${className}`}
    >
      {icon && (
        <Image
          src={icon}
          alt={name}
          width={size}
          height={size}
          sizes={`${size}px`}
          className="size-full object-contain"
        />
      )}
    </span>
  );
}

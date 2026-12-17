"use client";

import { useState } from "react";

interface FlashValueProps {
  value: string;
  className?: string;
}

/** Valor destacado en latón que destella solo cuando cambia (no al montarse). */
export function FlashValue({ value, className = "" }: FlashValueProps) {
  const [prev, setPrev] = useState(value);
  const [flash, setFlash] = useState(false);
  if (value !== prev) {
    setPrev(value);
    setFlash(true);
  }

  // La key reinicia la animación cada vez que cambia el valor.
  return (
    <span
      key={value}
      className={`font-display font-semibold text-brass${className ? ` ${className}` : ""}${flash ? " flash-value" : ""}`}
    >
      {value}
    </span>
  );
}

"use client";

import { useEffect, useRef } from "react";

/** Lleva el foco al elemento (el título del paso) cuando cambia `key`, no al montar. */
export function useFocusOnChange<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  const previous = useRef(key);

  useEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    ref.current?.focus();
  }, [key]);

  return ref;
}

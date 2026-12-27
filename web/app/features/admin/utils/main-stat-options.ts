import type { MainStatSlot } from "../interfaces/publish.interface";
import { MAIN_STAT_SLOTS } from "./publish-request";

/** Respuesta de GET builds/main-stat-options. Mantener sincronizado con backend/src/builds. */
export interface MainStatSlotOptions {
  slot: MainStatSlot;
  options: { property: string; name: string; is_percent: boolean }[];
}

function isFields(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Null si algo no se reconoce: omitir una opción haría que el editor borrara la elegida. */
export function parseMainStatOptions(body: unknown): MainStatSlotOptions[] | null {
  if (!Array.isArray(body)) return null;
  const slots: MainStatSlotOptions[] = [];
  for (const item of body) {
    if (!isFields(item) || !Array.isArray(item.options)) return null;
    const slot = MAIN_STAT_SLOTS.find((known) => known === item.slot);
    if (!slot) return null;

    const options: MainStatSlotOptions["options"] = [];
    for (const option of item.options) {
      if (!isFields(option)) return null;
      const { property, name, is_percent } = option;
      if (typeof property !== "string" || typeof name !== "string") return null;
      if (typeof is_percent !== "boolean") return null;
      options.push({ property, name, is_percent });
    }
    slots.push({ slot, options });
  }
  return slots;
}

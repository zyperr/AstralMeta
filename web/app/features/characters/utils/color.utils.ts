import { ELEMENT_FROM_API, ELEMENTS } from "./character.meta";

/** Color del elemento tal como viene de la API ("Fire", "Thunder"…). Devuelve una variable CSS. */
export const getElementColor = (element: string): string => {
  const id = ELEMENT_FROM_API[element];
  return id ? ELEMENTS[id].color : "#ffffff";
};

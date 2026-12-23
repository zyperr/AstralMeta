/** El Trazacaminos viene con el marcador del juego en lugar de nombre. */
const PLAYER_NAME = "{NICKNAME}";

/** Nombre para mostrar: reemplaza el marcador del Trazacaminos. */
export function displayName(name: string): string {
  return name.includes(PLAYER_NAME) ? "Trazacaminos" : name;
}

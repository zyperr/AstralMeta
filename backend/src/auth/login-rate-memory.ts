export const VENTANA_MS = 60_000;
export const VENCIMIENTO_SEGUNDOS = 125;
const MAXIMO_ENTRADAS = 10_000;
const ESPERA_SIN_LUGAR_SEGUNDOS = 60;

export type LimiteLogin = { clave: string; limite: number };
export type ResultadoLimite = { permitido: boolean; esperaSegundos: number };
type Entrada = { cantidad: number; venceEn: number };

/**
 * Ventana deslizante en enteros, para evitar errores de coma flotante. Devuelve
 * los segundos de espera, o `null` si el intento entra en el límite. El script
 * Lua del limitador repite este cálculo: hay que cambiarlos juntos.
 */
export function calcularEspera(
  anterior: number,
  actual: number,
  transcurridoMs: number,
  limite: number,
): number | null {
  const restanteMs = VENTANA_MS - transcurridoMs;
  if (
    anterior * restanteMs + (actual + 1) * VENTANA_MS <=
    limite * VENTANA_MS
  ) {
    return null;
  }

  const libres = limite - 1 - actual;
  const esperaMs =
    libres >= 0
      ? restanteMs - Math.floor((libres * VENTANA_MS) / anterior)
      : restanteMs +
        VENTANA_MS -
        Math.floor(((limite - 1) * VENTANA_MS) / actual);
  return Math.max(1, Math.ceil(esperaMs / 1000));
}

/** Respaldo del limitador cuando Redis no responde. */
export class LoginRateMemory {
  private readonly entradas = new Map<string, Entrada>();

  get tamano(): number {
    return this.entradas.size;
  }

  consumir(limites: LimiteLogin[], ahoraMs = Date.now()): ResultadoLimite {
    const ventana = Math.floor(ahoraMs / VENTANA_MS);
    const transcurridoMs = ahoraMs % VENTANA_MS;

    // Se evalúan todos antes de sumar: un intento bloqueado no cuenta.
    for (const { clave, limite } of limites) {
      const espera = calcularEspera(
        this.leer(`${clave}:${ventana - 1}`, ahoraMs),
        this.leer(`${clave}:${ventana}`, ahoraMs),
        transcurridoMs,
        limite,
      );
      if (espera !== null) {
        return { permitido: false, esperaSegundos: espera };
      }
    }

    const claves = limites.map(({ clave }) => `${clave}:${ventana}`);
    const nuevas = claves.filter((clave) => !this.entradas.has(clave)).length;
    if (!this.hayLugar(nuevas)) {
      this.purgar(ahoraMs);
      if (!this.hayLugar(nuevas)) {
        return {
          permitido: false,
          esperaSegundos: ESPERA_SIN_LUGAR_SEGUNDOS,
        };
      }
    }

    for (const clave of claves) {
      const entrada = this.entradas.get(clave);
      if (entrada) {
        entrada.cantidad++;
      } else {
        this.entradas.set(clave, {
          cantidad: 1,
          venceEn: ahoraMs + VENCIMIENTO_SEGUNDOS * 1000,
        });
      }
    }
    return { permitido: true, esperaSegundos: 0 };
  }

  private leer(clave: string, ahoraMs: number): number {
    const entrada = this.entradas.get(clave);
    return entrada && entrada.venceEn > ahoraMs ? entrada.cantidad : 0;
  }

  // Sin entradas nuevas siempre hay lugar, aunque el Map esté lleno.
  private hayLugar(nuevas: number): boolean {
    return nuevas === 0 || this.entradas.size + nuevas <= MAXIMO_ENTRADAS;
  }

  private purgar(ahoraMs: number): void {
    for (const [clave, { venceEn }] of this.entradas) {
      if (venceEn <= ahoraMs) this.entradas.delete(clave);
    }
  }
}

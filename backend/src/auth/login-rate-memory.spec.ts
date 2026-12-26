import { calcularEspera, LoginRateMemory } from './login-rate-memory.js';

// Inicio exacto de una ventana de 60 segundos.
const INICIO = 60_000 * 1_000;

const limite = (clave: string, maximo = 5) => [{ clave, limite: maximo }];

function llenar(memoria: LoginRateMemory, cantidad: number, ahoraMs: number) {
  for (let i = 0; i < cantidad; i++) {
    memoria.consumir(limite(`relleno-${i}`), ahoraMs);
  }
}

describe('calcularEspera', () => {
  it.each([
    [4, 2, 20_000, 10],
    [0, 5, 20_000, 52],
  ])(
    'bloquea con anterior=%s, actual=%s y t=%s ms',
    (anterior, actual, transcurrido, espera) => {
      expect(calcularEspera(anterior, actual, transcurrido, 5)).toBe(espera);
    },
  );

  it('permite cuando la estimación más uno iguala el límite', () => {
    expect(calcularEspera(0, 4, 20_000, 5)).toBeNull();
  });
});

describe('LoginRateMemory', () => {
  it('pondera la ventana anterior', () => {
    const memoria = new LoginRateMemory();
    for (let i = 0; i < 5; i++) {
      memoria.consumir(limite('a'), INICIO);
    }

    expect(memoria.consumir(limite('a'), INICIO + 60_000)).toEqual({
      permitido: false,
      esperaSegundos: 12,
    });
    expect(memoria.consumir(limite('a'), INICIO + 72_000).permitido).toBe(true);
  });

  it('purga las vencidas cuando las entradas nuevas no entran', () => {
    const memoria = new LoginRateMemory();
    llenar(memoria, 10_000, INICIO);

    expect(memoria.consumir(limite('nueva'), INICIO + 125_000).permitido).toBe(
      true,
    );
    expect(memoria.tamano).toBe(1);
  });

  it('bloquea 60 segundos sin sumar si está llena y nada venció', () => {
    const memoria = new LoginRateMemory();
    llenar(memoria, 9_999, INICIO);
    memoria.consumir(limite('existente', 3), INICIO);
    const ambas = [
      { clave: 'existente', limite: 3 },
      { clave: 'nueva', limite: 3 },
    ];

    expect(memoria.consumir(ambas, INICIO)).toEqual({
      permitido: false,
      esperaSegundos: 60,
    });
    expect(memoria.tamano).toBe(10_000);
    // Las claves existentes siguen sumando y el rechazo anterior no contó.
    expect(memoria.consumir(limite('existente', 3), INICIO).permitido).toBe(
      true,
    );
    expect(memoria.consumir(limite('existente', 3), INICIO).permitido).toBe(
      true,
    );
    expect(memoria.consumir(limite('existente', 3), INICIO).permitido).toBe(
      false,
    );
  });
});

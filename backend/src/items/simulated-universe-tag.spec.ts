import { mentionsSimulatedUniverse } from './simulated-universe-tag.js';

describe('mentionsSimulatedUniverse', () => {
  it('ignora mayúsculas', () => {
    expect(mentionsSimulatedUniverse(['Universo Simulado'])).toBe(true);
    expect(mentionsSimulatedUniverse(['UNIVERSO SIMULADO'])).toBe(true);
    expect(mentionsSimulatedUniverse(['universo simulado'])).toBe(true);
  });

  it('ignora las tildes', () => {
    expect(mentionsSimulatedUniverse(['Únìvérsó Símúlàdo'])).toBe(true);
  });

  it('reconoce la frase dentro de un texto más largo', () => {
    expect(
      mentionsSimulatedUniverse([
        'Dispositivo de inmersión del Mundo 3 del Universo Simulado',
      ]),
    ).toBe(true);
  });

  it('basta con que un texto de la lista la mencione', () => {
    expect(
      mentionsSimulatedUniverse(['Cáliz carmesí', 'De enemigos en el Universo Simulado']),
    ).toBe(true);
  });

  it('no cuenta "Universo Diferenciado"', () => {
    expect(mentionsSimulatedUniverse(['Universo Diferenciado'])).toBe(false);
  });

  it('devuelve false con null, undefined o lista vacía', () => {
    expect(mentionsSimulatedUniverse(null)).toBe(false);
    expect(mentionsSimulatedUniverse(undefined)).toBe(false);
    expect(mentionsSimulatedUniverse([])).toBe(false);
  });
});

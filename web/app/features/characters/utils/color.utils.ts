// Exportamos una función pura que recibe el elemento y devuelve un color hexadecimal
export const getElementColor = (element: string): string => {
  const elementColors: Record<string, string> = {
    Wind: '#3ddb85',       // Verde viento
    Fire: '#f44336',       // Rojo fuego
    Ice: '#00bfff',        // Celeste hielo
    Thunder: '#c27dff',  // Morado rayo
    Physical: '#a3a3a3',   // Gris físico
    Quantum: '#5c5c99',    // Índigo cuántico
    Imaginary: '#f3d951',  // Amarillo imaginario    
  };

  // Si el elemento existe en el diccionario devuelve su color, sino devuelve blanco
  return elementColors[element] || '#ffffff';
};
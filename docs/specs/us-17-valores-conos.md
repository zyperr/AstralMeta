# US-17: Valores de los conos de luz al truncar

- **Estado:** historia terminada; comprobada el 2026-12-27
- **Cambio:** commit `888a170` (2026-12-17). Los conos pasaron a usar `parseGameText`, como las habilidades.

## Corrección del 2026-12-27: se muestra el valor exacto

"Sentimiento compartido" vale 10 / **12,5** / 15 / **17,5** / 20 %, según confirmó el propietario. Ni redondear (13%) ni truncar (12%) daba el valor correcto, así que `formatGameParam` ahora muestra los decimales que tenga el valor, hasta 2. Reemplaza la regla "trunca como el juego" del backlog.

Alcanza a todo lo que usa `GameText`: 63 valores de conos, 3.387 de habilidades y 3 de rastros. Los demás no cambian. La columna "exacto" de la tabla de abajo es lo que se ve hoy.

Las estadísticas base de los personajes (`formatStat`) siguen truncando: es otra función y no se revisó.

## Comparación anterior a la corrección

Se comparó el código anterior con el actual en los 172 conos y sus 5 superposiciones: **2770 valores, 2717 iguales y 53 distintos**, en 19 conos. Las 53 diferencias son de una unidad y tienen la misma causa: el valor exacto lleva decimales y la descripción pide un entero (`[i]`). Antes se redondeaba y ahora se trunca.

Los valores que piden decimales (`[f1]`, `[f2]`) no cambiaron: se siguen redondeando. No quedó ningún marcador sin resolver.

## Valores que cambiaron

"Valor" es la posición del dato en la descripción (`#1` es el 1.º).

| Cono | Valor | Antes → ahora |
|---|---|---|
| Fruto excelente (20008) | 1.º | S2: 8 → 7 (exacto 7,5), S4: 11 → 10 (exacto 10,5) |
| Sentimiento compartido (21007) | 1.º | S2: 13% → 12% (exacto 12,5), S4: 18% → 17% (exacto 17,5) |
| ¡Guau! ¡Hora de pasear! (21026) | 1.º | S2: 13% → 12% (exacto 12,5), S4: 18% → 17% (exacto 17,5) |
| Esculpir la luna y tejer las nubes (21032) | 1.º | S2: 13% → 12% (exacto 12,5), S4: 18% → 17% (exacto 17,5) |
| Esculpir la luna y tejer las nubes (21032) | 3.º | S2: 8% → 7% (exacto 7,5), S4: 11% → 10% (exacto 10,5) |
| Lejos del fuego (21038) | 2.º | S3: 38% → 37% (exacto 37,5), S4: 44% → 43% (exacto 43,75) |
| Promesa grabada (21042) | 2.º | S2: 19% → 18% (exacto 18,75), S3: 23% → 22% (exacto 22,5) |
| Vacaciones en las termas (21061) | 3.º | S2: 12% → 11% (exacto 11,5) |
| Grabación ninja: Cacería del Sonido (22003) | 2.º | S2: 23% → 22% (exacto 22,5), S4: 32% → 31% (exacto 31,5) |
| De vuelta a la tierra (23034) | 2.º | S3: 20% → 19% (exacto 19,5), S4: 22% → 21% (exacto 21,75) |
| Despedidas más bellas (23040) | 1.º | S2: 38% → 37% (exacto 37,5), S4: 53% → 52% (exacto 52,5) |
| Que arda el alba (23044) | 2.º | S2: 23% → 22% (exacto 22,5), S4: 32% → 31% (exacto 31,5) |
| Infierno donde arden los ideales (23046) | 4.º | S2: 13% → 12% (exacto 12,5), S4: 18% → 17% (exacto 17,5) |
| A la estrella de la larga noche (23049) | 1.º | S2: 38% → 37% (exacto 37,5), S4: 53% → 52% (exacto 52,5) |
| A la estrella de la larga noche (23049) | 2.º | S2: 23% → 22% (exacto 22,5), S4: 28% → 27% (exacto 27,5) |
| A la estrella de la larga noche (23049) | 3.º | S2: 38% → 37% (exacto 37,5), S4: 53% → 52% (exacto 52,5) |
| A través de montañas y ríos (23051) | 5.º | S2: 13% → 12% (exacto 12,5), S4: 18% → 17% (exacto 17,5) |
| A través de montañas y ríos (23051) | 6.º | S2: 13% → 12% (exacto 12,5), S4: 18% → 17% (exacto 17,5) |
| Cuando se decidió a ver (23054) | 3.º | S2: 38% → 37% (exacto 37,5), S4: 53% → 52% (exacto 52,5) |
| Colores para el mañana (23055) | 4.º | S2: 28% → 27% (exacto 27,5), S4: 39% → 38% (exacto 38,5) |
| Colores para el mañana (23055) | 5.º | S2: 13% → 12% (exacto 12,5), S4: 18% → 17% (exacto 17,5) |
| El final de una mentira (23056) | 5.º | S2: 23% → 22% (exacto 22,5), S4: 28% → 27% (exacto 27,5) |
| Nuevo cuerpo del averno ardiente (23059) | 1.º | S2: 38% → 37% (exacto 37,5), S4: 53% → 52% (exacto 52,5) |
| Nuevo cuerpo del averno ardiente (23059) | 4.º | S2: 38% → 37% (exacto 37,5), S4: 53% → 52% (exacto 52,5) |
| Nuevo cuerpo del averno ardiente (23059) | 5.º | S2: 38% → 37% (exacto 37,5), S4: 53% → 52% (exacto 52,5) |
| Levántate y canta (23063) | 1.º | S2: 38% → 37% (exacto 37,5), S4: 53% → 52% (exacto 52,5) |
| Levántate y canta (23063) | 2.º | S2: 33% → 32% (exacto 32,5), S4: 38% → 37% (exacto 37,5) |

## Criterios de la historia

| Criterio | Estado |
|---|---|
| 1. Un solo intérprete de marcadores, en `core/utils/game-text.ts` | Cumple |
| 2. `FlashValue` y `GameText` compartidos; el destello respeta `prefers-reduced-motion` | Cumple |
| 3. Los conos resaltan el daño elemental; sin `renderPassive`, `.lc-val` ni `.skill-val` | Cumple |
| 4. Los valores coinciden y los que cambian están listados | Cumple, con esta lista y la corrección de arriba |
| 5. Tests del intérprete movidos y ampliados | Cumple |

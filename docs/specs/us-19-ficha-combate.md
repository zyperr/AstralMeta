# US-19: Ficha de combate de habilidades

- **Estado:** aprobada y terminada el 2026-12-27
- **Fecha:** 2026-12-27
- **Depende de:** US-17 (texto del juego) y US-18 (datos de combate), ya en `desarrollo`

## 1. Propuesta

**Problema.** La API entrega la energía, la ruptura y los puntos de habilidad de cada habilidad, pero la web no los muestra. Además hay tarjetas repetidas o vacías: Acheron tiene 5 definitivas y Rappa 4, tres de ellas sin nombre ni descripción útil.

**Resultado.** Cada habilidad muestra sus datos de combate y cada tarjeta aporta algo propio.

**Ya está hecho (solo se comprueba):** el directorio con 5 Trazacaminos en carta partida y el selector ♂/♀ del perfil.

**Fuera de alcance:** cambios en el backend o en la base, y los pendientes menores del panel (US-07).

## 2. Requisitos

### Datos de combate

| ID | Requisito |
|---|---|
| R1 | Cada tarjeta muestra, en este orden y solo si hay dato: objetivo, coste, energía, ruptura y puntos de habilidad. |
| R2 | **Energía:** `Energía +20`, desde `energy_gain`. |
| R3 | **Ruptura:** `Ruptura 10`. Si alcanza a otros enemigos, los agrega: `Ruptura 20 · adyacentes 10`, `Ruptura 5 · a todos 10`. Si solo existe "a todos", dice `Ruptura a todos 10`. |
| R4 | **Puntos:** `Pts. de habilidad +1` si los da y `Pts. de habilidad −1` si los gasta. |
| R5 | **Coste:** solo en la primera definitiva, `Coste de energía 120`, desde `max_sp`. |
| R6 | Si ninguna habilidad del personaje da energía, su definitiva usa otro recurso: dice `Coste 9`, sin "energía". Son 7: Feixiao, Cirene, Acheron, Castorice, Fainón, Silver Wolf Niv. 999 y Eón ★ Aha. Castorice no tiene valor y no muestra coste. La cabecera de la ficha sigue la misma regla. |
| R7 | Un dato `null` o `0` no se muestra. |
| R8 | Las respuestas viejas sin estos campos siguen funcionando: la tarjeta sale sin esos datos. |

### Tarjetas que se ocultan

Se comparan solo habilidades de la misma versión (normal o mejorada) y del mismo tipo. **Principal** es la que tiene marcadores de valores (`#1[i]`) en su descripción.

| ID | Requisito |
|---|---|
| R9 | Una habilidad sin marcadores se oculta si existe una principal y además cumple una de estas: no tiene descripción; su objetivo es "Cancelar"; o tiene ruptura y sus valores están todos en la principal. |
| R10 | La ruptura de las ocultas se suma a la principal **solo si la principal tiene 0**. En Rappa el básico ya trae el total (10 + 10 + 5 = 25). |
| R11 | Una habilidad con texto propio nunca se oculta. Siguen visibles las de Aglaea (140209), Larganoche (1141305), Cirene (141514 y 1141505), Trazacaminos (800709) y Luciérnaga (1131009). |
| R12 | El contador de cada pestaña cuenta solo las visibles. |

R9 reemplaza la regla del backlog, que ocultaba 5 habilidades con texto útil y dejaba repetidas en Rappa. Con los datos actuales oculta 15 tarjetas:

| Personaje | Ocultas | Suma a la principal |
|---|---|---|
| Acheron | 130814, 130815, 130816, 130817 | Ruptura 15 · a todos 20 |
| Rappa | 131714, 131715, 131716, 131717 | Ruptura 20 · a todos 10 · adyacentes 10 |
| Rappa | 131708, 131710, 131712 | no |
| Dan Heng - Imbibitor Lunae | 121309 | no |
| Mortenax Blade | 150709 | no |
| Gilgamesh | 150909 | no |
| Chispa | 150110 | no |

### Presentación

| ID | Requisito |
|---|---|
| R13 | Usa los chips que ya tiene `SkillCard`. La etiqueta va atenuada y el número en la fuente monoespaciada. |
| R14 | A 300 px los chips bajan de línea sin desbordar. |
| R15 | Un lector de pantalla lee cada dato completo: "menos 1", no solo el signo. |

### Ya hecho, a comprobar

| ID | Requisito |
|---|---|
| R16 | El directorio muestra 5 Trazacaminos con la carta partida en diagonal. |
| R17 | El selector ♂/♀ cambia el retrato y el texto por género, y funciona con teclado. |
| R18 | El buscador no repite Trazacaminos. La deduplicación de `search.adapter.ts` ya no está. La de `search.ranking.ts` se queda: evita que las sugerencias sin consulta se llenen de Trazacaminos. |

## 3. Diseño

Definitiva y básico de Seele:

```
[ATQ individual] [Coste de energía 120] [Energía +5] [Ruptura 30]
[ATQ individual] [Energía +20] [Ruptura 10] [Pts. de habilidad +1]
```

Definitiva de Acheron:

```
[ATQ AdE] [Coste 9] [Ruptura 15 · a todos 20]
```

Solo cambia `web/app/features/characters/`:

| Archivo | Cambio |
|---|---|
| `interfaces/character.interface.ts` | Seis campos opcionales en `CharacterSkillApi` y `combat` en `CharacterSkill` |
| `utils/character.skill-merge.ts` (nuevo) | Ocultar y sumar (R9 a R11), función pura |
| `utils/character.skill-chips.ts` (nuevo) | Datos de combate a textos (R1 a R7), función pura |
| `utils/character.skills.ts` | Lee los campos y aplica la limpieza a cada versión |
| `components/SkillCard.tsx`, `CharacterSkills.tsx` | Muestran los chips |

**Límites conocidos.**

- ~~La tarjeta del directorio decía "energía" en los 7 personajes de R6~~ (resuelto): `GET /characters` agrega a cada item `uses_energy` (falso con datos de combate y ninguna habilidad que dé energía; verdadero si no hay datos), calculado con una consulta agregada solo por los ids de la página. La tarjeta, si es falso, dice "Coste de la definitiva" y no muestra "EN"; si falta el campo (respuesta vieja o en caché) supone energía.
- La API da la ruptura "a todos" y la principal por separado, sin decir si se suman sobre el objetivo. La ficha muestra ambos valores tal como vienen.

## 4. Tareas

| ID | Tarea | Requisitos | Depende de |
|---|---|---|---|
| T1 ✅ | Leer los datos y armar los chips | R1–R8, R13–R15 | — |
| T2 ✅ | Ocultar tarjetas y sumar la ruptura | R9–R12 | T1 |
| T3 ✅ | Comprobar Trazacaminos y buscador | R16–R18 | — |
| T4 ✅ | Verificación final y cierre en el backlog (US-17, US-18 y US-19) | todos | T1–T3 |

## 5. Verificación

- **Tests:** cada requisito de R1 a R12, con los datos reales de Seele, Acheron, Rappa, Dan Heng IL, Luciérnaga y Aglaea.
- **Datos reales:** los 94 personajes de la API ocultan exactamente las 15 tarjetas de la tabla y ninguna más.
- **Navegador:** Seele, Acheron, Rappa y un Trazacaminos, a 300, 768 y 1280 px, sin errores de consola y con teclado.
- `pnpm test`, `tsc` de la web y `pnpm lint`.

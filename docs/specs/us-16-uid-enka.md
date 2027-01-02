# US-16: Personajes del jugador (UID con Enka y carga manual)

- **Estado:** aprobada el 2026-12-29; en implementación en `feat/us-16-uid-enka`
- **Fecha:** 2026-12-29
- **Depende de:** US-24 (cuentas de jugador), ya en `desarrollo`
- **Habilita:** US-25 (perfil público) y US-15 (OCR de reliquias, como otra fuente)

## 1. Propuesta

**Problema.** Un jugador tiene cuenta, pero AstralMeta no sabe qué personajes tiene ni cómo los armó.

**Resultado.** El jugador vincula su UID, prueba que es suyo con un código en la firma del juego y, con un botón, trae los personajes que muestra: nivel, Eidolones, trazas, cono de luz y reliquias. AstralMeta guarda su propia copia, que crece en cada sincronización. Los personajes que no muestra en el juego los puede cargar, editar y quitar a mano, con el mismo detalle.

**Principio:** nunca se piden credenciales del juego ni de HoYoLAB. Solo se lee lo que el jugador ya hizo público.

**Fuera de alcance:** perfil público (US-25), comparar con la build recomendada (US-25), OCR (US-15), sincronización automática, historial de builds, varios UID por cuenta, stats finales del personaje (US-25), leer personajes que el jugador no muestra (Enka no los expone).

## 2. Especificación

### Decisiones del usuario (2026-12-29)

- Un solo UID por cuenta.
- Se sincroniza solo con un botón.
- Si un personaje ya estaba guardado, queda la última build.
- Al desvincular se borran los personajes guardados, con aviso previo.
- Si otra cuenta verifica un UID ya vinculado, el UID pasa a la cuenta nueva.
- Los stats finales del personaje quedan para la US-25.
- Los personajes también se cargan, editan y quitan a mano, con reliquias completas (set, nivel, stat principal y 4 substats).
- Si un personaje cargado o editado a mano llega desde Enka, se pregunta en cada caso.

- Agregar un personaje no es llenar un formulario: es un editor visual, parecido al menú del juego, que arranca con la build recomendada.
- Los substats se eligen tocando el stat y se ajustan con + y -. Las trazas arrancan al máximo que permite el nivel.
- Página propia "Mis personajes"; en `/cuenta` queda solo el vínculo del UID.
- Una reliquia se puede copiar de otro personaje. No hay inventario.
- El editor guarda con un botón.
- Al verificar el UID se traen los personajes en el mismo momento.

### Requisitos

**Vincular**

| ID | Requisito |
|---|---|
| R1 | Una cuenta vincula un solo UID. Para usar otro, primero desvincula el actual. |
| R2 | El UID tiene 9 dígitos. Cualquier otro valor se rechaza sin consultar a Enka. |
| R3 | Al ingresar el UID se muestra un código corto (`AM-` y 6 caracteres sin letras ni números confundibles) con instrucciones para ponerlo en la firma del juego. |
| R4 | El código vale 24 horas y solo para ese usuario y ese UID. Pedir otro anula el anterior. |
| R5 | "Verificar" lee la firma desde Enka. Se acepta si contiene el código, sin distinguir mayúsculas e ignorando espacios y etiquetas de color. |
| R6 | Si el código no aparece, se avisa que el cambio puede tardar unos minutos y cuándo se puede reintentar. El código sigue vigente. |
| R7 | Después de verificar, el jugador puede volver a su firma anterior: no se vuelve a comprobar. |
| R8 | Un UID está vinculado a una sola cuenta a la vez. Si otra cuenta lo verifica, pasa a ella: se borran el vínculo y los personajes de la cuenta anterior en la misma transacción, y su dueño recibe un email. |
| R9 | Hasta verificar no se guarda ni se muestra ningún dato del juego de ese UID. Al verificar se guardan los personajes que vinieron en esa misma respuesta (R10-R19), sin otra consulta. |

**Sincronizar**

| ID | Requisito |
|---|---|
| R10 | "Sincronizar" trae los personajes visibles en Enka y guarda de cada uno: nivel, ascensión, Eidolones, trazas, cono (nivel, ascensión, superposición) y reliquias (nivel, stat principal y substats). |
| R11 | Los personajes que ya no se muestran en el juego se conservan, con la fecha de su última actualización. |
| R12 | Un personaje que ya había venido de Enka se reemplaza entero por la versión nueva, incluidas sus reliquias, en una sola transacción. |
| R13 | Se respeta el `ttl` de Enka y un mínimo propio de 1 minuto entre consultas por UID, aunque lleguen en paralelo. El botón muestra cuánto falta. |
| R14 | Si Enka falla, tarda más de 10 segundos o está en mantenimiento, no se borra ni cambia nada: se muestra la última copia y el motivo. |
| R15 | Si Enka pide frenar (429), no se le vuelve a consultar desde ninguna cuenta hasta que pase la espera. |
| R16 | Si el showcase está vacío u oculto, se explica cómo mostrar personajes en el juego. No se borra lo guardado. |
| R17 | Una respuesta con forma inesperada se rechaza completa: no se guardan datos a medias. |
| R18 | Un personaje, cono o reliquia que AstralMeta todavía no tiene se guarda por su id y se muestra como "Sin datos todavía". Nunca se inventan valores. |
| R19 | El Trazacaminos usa los datos de su vía, iguales para los dos, y muestra la imagen del que juega la persona: el id que da Enka es impar para el masculino y par para el femenino, y la base ya guarda las dos imágenes. |

**Ver y administrar**

| ID | Requisito |
|---|---|
| R20 | `/cuenta` suma la pestaña "Juego": UID, apodo, nivel, última sincronización, sincronizar y desvincular. La página `/mis-personajes`, con enlace en el encabezado al tener sesión, muestra los personajes guardados y también deja sincronizar. |
| R21 | Cada personaje se abre para ver cono, reliquias con stat principal y substats, Eidolones y trazas. |
| R22 | Por ahora solo el dueño ve estos datos. Mostrarlos a otros es la US-25. |
| R23 | Se puede quitar un personaje guardado. Si sigue visible en el juego, vuelve en la próxima sincronización, y se avisa. |
| R24 | Desvincular pide confirmar y borra el UID y los personajes que vinieron de Enka. Los cargados o editados a mano se conservan, igual que si el UID pasa a otra cuenta (R8). |
| R25 | Borrar la cuenta borra también estos datos al terminar los 14 días de gracia. |
| R26 | Se indica que los datos vienen de Enka.Network, con un enlace. |

**Cargar y editar a mano**

| ID | Requisito |
|---|---|
| R27 | Se puede agregar cualquier personaje del catálogo, también sin haber vinculado un UID. Cada usuario guarda como mucho una versión de cada personaje: si ya tiene a Seele, la edita en lugar de agregar otra Seele. Otros usuarios pueden tener la suya. |
| R28 | El editor incluye: nivel, ascensión, Eidolones, trazas, cono (nivel, ascensión, superposición) y las 6 reliquias. Solo el personaje y su nivel son obligatorios: el resto se puede dejar para después. |
| R29 | Cada reliquia lleva set, rareza, nivel, stat principal y hasta 4 substats con el valor que muestra el juego. |
| R30 | Solo se aceptan combinaciones posibles en el juego: pieza de ese set en esa ranura, stat principal válido para la ranura, substats sin repetir y distintos del principal, valores dentro del rango de la rareza, cono de la misma vía y niveles acordes a la ascensión. El error indica qué campo corregir. |
| R31 | Se puede editar cualquier personaje guardado. Uno que vino de Enka pasa a ser manual al editarlo, hasta la próxima sincronización que lo traiga (R33). |
| R32 | Cada personaje indica si sus datos vienen de Enka o se cargaron a mano, y desde cuándo. |
| R33 | Enka es la fuente de verdad: si al sincronizar llega un personaje manual, se reemplaza entero y vuelve a ser de Enka, y se avisa cuáles cambiaron. Los que no están en la vitrina no se tocan. (Cambiado el 2027-01-01; antes se preguntaba por cada uno.) |
| R34 | Sin efecto desde el 2027-01-01: al no haber conflictos, no se guarda la respuesta de Enka para resolverlos. |
| R35 | Los cambios se guardan con un botón. Si el guardado falla no se pierde nada, y salir con cambios sin guardar pide confirmar. |
| R36 | Agregar empieza eligiendo el personaje por su retrato, con los filtros de siempre (vía, elemento, rareza). |
| R37 | El editor se abre a nivel 80 con la build recomendada de AstralMeta: cono, sets y stats principales. Los substats quedan vacíos, porque dependen de cada jugador. Si no hay build recomendada, arranca vacío y lo indica. Nada se guarda hasta tocar "Guardar". |
| R38 | El personaje queda siempre a la vista con sus ranuras alrededor (cono, 6 reliquias, trazas, Eidolones). Tocar una ranura abre su selector sin salir del editor. |
| R39 | Los substats se eligen tocando el stat; + y - recorren solo valores posibles en el juego. No hace falta escribir ningún número; los niveles (personaje, cono y reliquia) se ajustan con + y - o escribiéndolos. |
| R40 | Las trazas arrancan al máximo que permite la ascensión del personaje, y se bajan tocándolas en el árbol. |
| R41 | Al llenar una ranura de reliquia se puede copiar la pieza de esa misma ranura de otro personaje guardado. Son copias: cambiar una no cambia la otra. |
| R42 | Todo el editor se usa con el pulgar en un celular y también con teclado, con botones de 48 px. |

### Aclaraciones

- **Stats finales** (ATQ, VEL o CRIT totales del personaje): hoy no existe un cálculo reutilizable; el actual cubre solo stats base e impacto de builds. Queda para la US-25, junto con la comparación de builds.
- **Reliquias:** Enka no da un identificador propio de cada pieza, así que una reliquia pertenece al personaje que la lleva.

## 3. Diseño técnico

### Datos

| Tabla | Contenido |
|---|---|
| `game_accounts` | `user_id` (único, borrado en cascada), `uid` (único), apodo, nivel, `verified_at`, `synced_at`, `next_sync_at` |
| `player_characters` | `user_id` (borrado en cascada), id del personaje (único por usuario; las dos variantes del Trazacaminos de una vía cuentan como el mismo), origen (`enka` o `manual`), nivel, ascensión, Eidolones, trazas, cono y `updated_at` |
| `player_relics` | personaje, ranura (única por personaje), id de la pieza, nivel, stat principal, substats y origen (`enka` o `manual`; la US-15 suma `ocr`) |
| `relic_sub_affixes` | catálogo nuevo desde StarRailRes: grupo, id, stat, base y paso |

- Los ids del catálogo se guardan sin clave foránea, para que un personaje nuevo no rompa la sincronización (R18).
- El código pendiente vive en Redis con vencimiento de 24 horas. No es secreto: va a estar en una firma pública.

### API (todas exigen sesión)

| Ruta | Hace |
|---|---|
| `GET /game-account` | UID y estado de la sincronización |
| `POST /game-account/link` | valida el UID y devuelve el código (R2-R4) |
| `POST /game-account/verify` | lee la firma y vincula (R5-R9) |
| `POST /game-account/sync` | sincroniza; Enka reemplaza lo cargado a mano y la respuesta lista cuáles (`reemplazados`) (R10-R19, R33) |
| `DELETE /game-account` | R24 |
| `GET /player-characters` | personajes guardados |
| `PUT /player-characters/:characterId` | agrega o edita a mano (R27-R31). Campo opcional `versionEsperada`: el `actualizadoEn` que leyó el editor, o `null` si no estaba guardado; si ya no coincide (otra pestaña o una sincronización), 409 `{ message, codigo: 'personaje_cambiado' }` sin escribir nada; excepción: si lo guardado es `manual`, de la misma variante y exactamente igual a lo pedido (un reintento de un guardado que sí se hizo pero cuya respuesta se perdió), responde 200 con lo guardado, sin escribir ni cambiar `actualizadoEn`. Sin el campo no se compara |
| `DELETE /player-characters/:characterId` | R23 |

### Decisiones

- El backend consulta a Enka; el navegador nunca. Host fijo, `User-Agent` propio, sin seguir redirecciones, tamaño máximo de respuesta y 10 segundos de límite.
- La respuesta se valida por completo antes de escribir, y un adaptador la traduce a nuestro modelo.
- Los límites usan `LimiteSimpleService.reservar` (atómico), que ya existe.

## 4. Riesgos

| Riesgo | Cómo se trata |
|---|---|
| Enka no documenta su API de Star Rail y puede cambiarla | La respuesta real de T1, sin datos personales, se usa en los tests; una forma inesperada se rechaza (R17) |
| La firma tarda en verse: unos 2 minutos en la única medición, y puede ser más | Código de 9 caracteres válido 24 horas, y un aviso de cuándo reintentar (R6) |
| Enka no publica términos sobre guardar una copia. Su guía prohíbe recorrer UID en masa para llenar una base | Solo se consulta el UID que un jugador verificó o está verificando, cuando él lo pide; se respeta el `ttl` y se cita la fuente (R26) |

### Comprobado con una respuesta real (2026-12-29)

- 8 personajes: 3 de apoyo (`_assist`) y 5 del perfil. `ttl` de 60 segundos.
- Personajes, conos, piezas y trazas existen todos en nuestra base, incluidas las trazas de personajes mejorados (`enhancedId`, por ejemplo `11102xxx`).
- Substat = `base × cnt + step × step`; stat principal = `base + step × nivel`. Coinciden los 184 substats y los 48 stats principales. StarRailRes agrega `Base` al final de algunos nombres de stat.
- Enka omite los campos que valen 0 (nivel de reliquia, Eidolón, ascensión). Con la firma vacía tampoco manda `signature`; con una firma puesta llega tal cual se escribió. El código apareció entre 68 y 135 segundos después de empezar a consultar.

## 5. Tareas

| ID | Tarea | Requisitos |
|---|---|---|
| T1 | Medir la demora y el formato de la firma (el resto ya está comprobado) y dejar la respuesta de ejemplo sin datos personales | riesgos |
| T2 | Catálogo `relic_sub_affixes` en la sincronización de reliquias | R10, R30 |
| T3 | Migración, entidades y cliente de Enka con validación | R10, R14-R17 |
| T4 | Vincular, verificar y desvincular | R1-R9, R24, R25 |
| T5 | Sincronizar y quitar personajes (los conflictos de R33 y R34 se reemplazaron por T10c) | R10-R19, R23, R33 |
| T6 | Diseño de "Mis personajes", la pestaña "Juego" y editor de personajes en el canvas, para elegir | R20, R21, R27-R42 |
| T7 | Web: vincular, sincronizar y ver personajes | R20-R26 |
| T8 | **Primer PR:** revisión de seguridad independiente y prueba manual | T1-T7 |
| T9 | API de carga manual con sus reglas de validación | R27-R32 |
| T10 | Web: editor visual; T10c: Enka reemplaza lo cargado a mano y se avisa cuáles | R27-R42 |
| T11 | **Segundo PR:** revisión y prueba manual | T9, T10 |

Se entrega en dos partes: el primer PR ya sirve solo (UID y sincronización) y el segundo suma la carga manual. Las
tablas se diseñan completas desde el primero, para no rehacer nada.

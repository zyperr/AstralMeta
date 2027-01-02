# US-16 Personajes del jugador — seguimiento ODD

Primer PR: `feat/us-16-uid-enka` (mergeado, PR #31). Segundo PR: `feat/us-16-editor-manual` desde `desarrollo`. La especificación completa (R1-R42) es `docs/specs/us-16-uid-enka.md`:
leela entera antes de cualquier tarea. El usuario hace todos los commits.

## Specs

- S1: Especificación aprobada: `docs/specs/us-16-uid-enka.md`, requisitos R1-R42.
- S2: Trazacaminos: "ambos trailbraizer son iguales lo unico que cambia es su imagen y la tenemos, podemos detectar si es el masculino o femenino y simplemente mostrar su imagen."
- S3: Carga manual: "ami me gustaria que se puedieran agregar, editar, eliminar nuevos personajes mostrados".
- S4: Editor: "crear una manera dinamica de agregar los personajes y que no sea tedioso, escribiendo en formularios, que sea sencillo pero que ofrezca un menu similar al juego para que el usuario se sienta comodo al momento de personalizar o agregar un personaje nuevo".
- S5: Copiar el set: "podrias hacer un boton que copie el set completo de reliquias de un personaje. porque algunos o en su gran mayoria tienen un set muy parecido."
- S6: Enka manda: "lo mejor aca seria que enka sea la fuente de verdad ya que enka sabe verdaderamente como estan armados los personajes y su nivel." Opción elegida: "Enka siempre pisa": reemplaza sin preguntar y avisa cuáles cambió; los que no están en la vitrina no se tocan.

## Tasks

| ID | Tarea | Specs | Ruta | Estado | Evidencia |
|---|---|---|---|---|---|
| T1 | Demora y formato de la firma; respuesta de ejemplo sin datos personales | S1 | inline | hecha | `backend/test/fixtures/enka-showcase.json`; L3 |
| T2 | Catálogo `relic_sub_affixes` en la sincronización de reliquias | S1 | gentle-ai-worker | hecha | L4; commit aa4c4e2 |
| T3 | Migración, entidades y cliente de Enka con validación | S1, S2 | gentle-ai-worker | hecha | L4; migración 1798610900000; commits aa4c4e2, 139a5f8 |
| T4 | Vincular, verificar y desvincular | S1 | gentle-ai-worker | hecha | L5; commit 139a5f8 |
| T5 | Sincronizar, conflictos y quitar personajes | S1, S2 | gentle-ai-worker | hecha | L5; commit 139a5f8 |
| T6 | Diseño en el canvas: "Mis personajes", pestaña "Juego" y editor | S1, S3, S4 | gentle-ai-worker | hecha | Dirección 01 elegida; L7-L20; sin commit |
| T7 | Web: vincular, sincronizar y ver personajes | S1, S2 | gentle-ai-worker | hecha | L21-L23; commits 78f2fc1, e3e549a |
| T8 | Primer PR: revisión de seguridad independiente y prueba manual | S1 | gentle-ai-verify | hecha | L22-L23; PR #31 (9f6a916) |
| T9 | API de carga manual con sus reglas de validación | S1, S3 | gentle-ai-worker | hecha | L25-L28; commits 4f1e088, 1f5937f |
| T10-0 | Web: un solo encabezado para el sitio y el panel, y aviso de cambios sin guardar en `core/` | L31 | gentle-ai-worker | hecha | L31, L33 |
| T10a | Web: agregar y editar (personaje, nivel, Eidolones, trazas y cono), guardar | S1, S3, S4 | gentle-ai-worker | hecha | "Diseño T10"; L29-L30, L33-L34, L41; commits 68480f6, a4cf793 |
| T12 | Correcciones de los jueces sobre T10a: JD-B-001, JD-A-001, JD-A-002/003/004, JD-B-004 | S1, S3 | gentle-ai-worker + gentle-ai-verify | hecha | L38-L46; commits 92e69dc, 2105b3a |
| T10b | Web: reliquias, copiar una pieza y build recomendada | S1, S3, S4 | gentle-ai-worker + gentle-ai-verify | hecha | "Diseño T10"; L37, L41, L48-L53; commits a3159e2, 7276aad |
| T13 | Web: correcciones de la prueba manual de T10b (guardar sin cambios, - y + de substats, menú al mantener apretado) y copiar el set completo | S1, S4, S5 | gentle-ai-worker | hecha | "Diseño T13"; L53-L54, L57-L60; commits f9cd426, 6f91638 |
| T10c | API y web: al sincronizar, Enka reemplaza lo cargado a mano; se quitan los conflictos | S1, S6 | gentle-ai-worker + gentle-ai-verify | hecha | "Diseño T10c"; L53-L56, L58; commits fbc0edf, 6b48983 |
| T14 | Correcciones de los jueces de T11 | S1, S4, S5, S6 | gentle-ai-worker + gentle-ai-verify | hecha, falta la prueba manual | "Diseño T14"; L61-L63; sin commit |
| T11 | Segundo PR: revisión y prueba manual | S1 | — | en curso | — |

Risk: items 1 (escritura y borrado de datos del jugador), 2 (rutas con sesión, prueba de propiedad del UID).

## Diseño T2 (decidido por el orquestador)

- Entidad `RelicSubAffix` (`relic_sub_affixes`), igual que `RelicMainAffix` más `step_num int`; clave `(group_id, affix_id)`.
  El grupo es `Relic.subAffixId`. Fuente: `index_new/es/relic_sub_affixes.json` de StarRailRes.
- `property` se guarda **sin** el sufijo `Base` (`CriticalChanceBase` → `CriticalChance`), que es como la nombra Enka;
  el nombre en español sale de `properties.json`. Es opcional en el sync, como `fetchMainAffixes`: si falla, deja un warn
  y conserva lo guardado.
- Valor de un substat = `base × count + step × steps`; cada mejora suma de 0 a `step_num` pasos.

## Diseño T3 (decidido por el orquestador)

Una sola migración con las cuatro tablas. Solo crea tablas: no toca ninguna existente.

- `game_accounts`: `id uuid`; `user_id uuid` único, FK a `users` con borrado en cascada; `uid text` único, `^[1-9][0-9]{8}$`;
  `nickname text`; `level int`; `verified_at`, `synced_at`, `next_sync_at timestamptz`.
- `player_characters`: `id uuid`; `user_id uuid` FK en cascada; `character_id int` (el id que existe en `characters`: para el
  Trazacaminos, el impar); `variant_id int` (el `avatarId` original, para elegir la imagen); `source` (`enka` | `manual`);
  `level` 1-80; `promotion` 0-6; `eidolon` 0-6; `enhanced_id int` o null; `traces jsonb` (`[{ point_id, level }]`, con los
  ids del catálogo); `light_cone_id`, `light_cone_level`, `light_cone_promotion`, `light_cone_superimposition` (1-5), todos
  null o todos con valor; `created_at`, `updated_at`. Único `(user_id, character_id)`.
- `player_relics`: `id uuid`; `player_character_id uuid` FK en cascada; `slot` (`HEAD`, `HAND`, `BODY`, `FOOT`, `NECK`,
  `OBJECT`); `relic_id int`; `level` 0-15; `main_affix_id int`; `sub_affixes jsonb` (`[{ affix_id, count, steps }]`, hasta 4);
  `source` (`enka` | `manual`). Único `(player_character_id, slot)`.
- Los valores de los stats no se guardan: se calculan con el catálogo al leer. Sin FK a los catálogos (R18).
- Cliente en `backend/src/enka/`: `EnkaClient.showcase(uid)` hace GET a `https://enka.network/api/hsr/uid/<uid>` (host
  constante), con `User-Agent` `AstralMeta/<versión> (+NEXT_PUBLIC_SITE_URL o el repositorio)`, `redirect: 'error'`, 10 s de
  límite que cubren también el cuerpo, y como mucho 1 MB leído por partes. Un `uid` inválido se rechaza sin consultar.
- Devuelve el modelo propio: `{ uid, apodo, nivel, firma: string | null, ttlSegundos, mostrados: boolean, personajes }`, ya
  traducido a las columnas de arriba. Enka omite los campos en 0 (nivel, ascensión, Eidolón, `step`, nivel de reliquia): se
  completan con 0. La ranura sale de `type` (1 HEAD, 2 HAND, 3 BODY, 4 FOOT, 5 NECK, 6 OBJECT). Un personaje repetido
  (apoyo y perfil) cuenta una vez. Trazacaminos: `character_id` = `variant_id` impar y trazas con prefijo impar.
- Se valida todo antes de devolver; cualquier forma, rango o tipo inesperado rechaza la respuesta entera (R17).
  `ttl` se acota entre 60 y 3600 segundos.
- Errores tipados `EnkaError` con `motivo`: `uid_invalido` (400), `no_encontrado` (404), `mantenimiento` (424), `limite` (429,
  con `esperaSegundos` de `Retry-After` acotado a 60-3600, 60 si falta) y `no_disponible` (resto, tiempo agotado, red, cuerpo
  inválido). El log lleva el motivo y el estado, nunca el UID, el apodo ni la firma.

## Diseño T4 y T5 (decidido por el orquestador)

Todo en `backend/src/playerCharacters/`. Todas las rutas exigen sesión y trabajan solo sobre `request.user!.id`.

- **Consulta a Enka (`ShowcaseService.obtener(uid)`).** Si hay una respuesta guardada en Redis (`enka:showcase:<uid>`, dura su
  `ttl`), la usa sin consultar. Si no, reserva de forma atómica 1 consulta por minuto por UID y llama al cliente. Si otra ya
  está en curso → 429 con `Retry-After`. Un 429 de Enka deja `enka:pausa` con su espera: mientras exista, ninguna cuenta
  consulta (R15). Así nadie bloquea el UID de otro: a lo sumo comparte una respuesta de hace menos de un minuto.
- Errores al usuario: sin personajes públicos o UID inexistente → 404 `codigo: 'uid_no_encontrado'`; mantenimiento, límite o
  falla → 503 `codigo: 'enka_no_disponible'` (con `Retry-After` si se sabe). Nunca cambian datos (R14).
- `POST /game-account/link {uid}` → `{ uid, codigo, venceEn }`. Código `AM-` y 6 caracteres de `23456789ABCDEFGHJKMNPQRSTUVWXYZ`
  con `crypto.randomInt`. Redis `enka:vinculo:<userId>`, 24 h; pedir otro lo reemplaza. Con un UID ya vinculado → 409.
  Límite de 10 por hora por usuario: acota cuántos UID ajenos se pueden consultar. Nunca dice si el UID es de otra cuenta.
- `POST /game-account/verify` → usa el UID pendiente, no uno del cuerpo. Compara la firma sin etiquetas `<...>`, sin espacios y
  en mayúsculas. Si no está → 409 `codigo: 'codigo_no_visible'` con `Retry-After` (lo que le queda a la respuesta guardada).
  Sin pendiente o vencido → 409 `codigo: 'sin_codigo'`.
- Al verificar, en una transacción: borra el `game_accounts` de otra cuenta con ese UID y sus personajes `enka` (R8), crea el
  propio y guarda los personajes de esa misma respuesta. Después borra el pendiente y, si hubo traspaso, avisa por email en
  segundo plano a la cuenta anterior (sin UID completo: solo los últimos 3 dígitos).
- `POST /game-account/sync` → `{ guardados, conflictos, sincronizadoEn, proximaEn }`. En una transacción que bloquea la fila de
  `game_accounts` (`FOR UPDATE`) y comprueba que el UID siga siendo el consultado: los personajes nuevos o `enka` se reemplazan
  enteros con sus reliquias; los `manual` no se tocan y salen como conflicto, salvo que sean iguales. Sin personajes visibles
  → 200 con `mostrados: false`, sin cambios (R16).
- Conflictos: la versión de Enka se guarda en Redis por usuario 30 minutos (R34). `POST /game-account/conflicts/:characterId`
  la aplica y el personaje vuelve a ser `enka`; vencida o de otro UID → 409 `codigo: 'conflicto_vencido'`.
- `DELETE /game-account` → 204; borra el vínculo, los personajes `enka`, el pendiente y los conflictos. Los `manual` quedan.
- `GET /game-account` → `{ cuenta, pendiente }` (cada uno o null). `GET /player-characters` → personajes con nombre, imágenes,
  cono y stats ya calculados con el catálogo; lo que falte en el catálogo sale con su id y `sinDatos: true` (R18).
  `DELETE /player-characters/:characterId` → 204 o 404. Todas las respuestas con `Cache-Control: no-store`.
- El log no lleva UID, apodo ni firma.

## Contrato de la API (T4 y T5, implementado)

Fechas en ISO. Todas: 401 sin sesión, 503 si falla la base o Redis. Los errores con código responden `{ message, codigo }`.

- `GET /game-account` → `{ cuenta: Cuenta | null, pendiente: { uid, codigo, venceEn } | null }`;
  `Cuenta = { uid, apodo, nivel, verificadaEn, sincronizadaEn|null, proximaEn|null }`.
- `POST /game-account/link {uid}` → `{ uid, codigo, venceEn }`. 400 UID inválido; 409 `cuenta_ya_vinculada`; 429 + `Retry-After`.
- `POST /game-account/verify` → `{ cuenta, mostrados, guardados, reemplazados }`. 409 `sin_codigo`, `codigo_no_visible`
  (+ `Retry-After`), `cuenta_ya_vinculada`; 404 `uid_no_encontrado`; 503 `enka_no_disponible` (`Retry-After` si se sabe); 429.
- `POST /game-account/sync` → `{ mostrados, guardados, reemplazados, sincronizadoEn|null, proximaEn|null }`. 409
  `cuenta_no_vinculada`, `cuenta_cambio`; 404, 503 y 429 como `verify`.
- `DELETE /game-account` → 204, también sin vínculo. `GET /player-characters` → `{ personajes: PersonajeVista[] }`.
  `DELETE /player-characters/:characterId` → 204 o 404.
- **Enka siempre pisa (T10c).** Al sincronizar y al verificar, todo personaje que llega de Enka se reemplaza entero (personaje y
  reliquias) y queda `origen: 'enka'`, también si estaba cargado a mano. `guardados` cuenta todos los que llegaron.
  `reemplazados = [{ characterId, nombre }]` lista solo los manuales cuya build era distinta (`nombre` en español del catálogo, o
  `null` si no está); si era igual solo cambia el origen y no se lista. Un personaje que no está en la vitrina no se toca, y si Enka
  falla o no se puede leer, tampoco. No existen `POST /game-account/conflicts/:characterId` ni `conflicto_vencido`, y Redis ya no
  guarda la respuesta de Enka para comparar.
- **Carga manual (T9).** `PUT /player-characters/:characterId` → 200 `{ personaje: PersonajeVista }`, tanto al agregar como al
  editar; reemplaza el personaje entero (mismo pedido, mismo resultado), queda con `origen: 'manual'`, conserva `creadoEn` y
  cambia `actualizadoEn`. No exige UID vinculado. 401 sin sesión. Cuerpo (solo `nivel` es obligatorio):
  `{ nivel, ascension?, eidolon?, mejoradoId?, varianteId?, trazas?: [{ pointId, nivel }],
  conoDeLuz?: { id, nivel, ascension?, superposicion? } | null,
  reliquias?: [{ ranura, id, nivel, principal, substats?: [{ afijoId, cantidad, mejoras }] }] }`. `principal` es el `afijoId`;
  el set y la rareza salen del `id` de la pieza; nunca se mandan valores calculados. Si falta: `ascension` es la menor que admite
  el nivel, `eidolon` 0, `superposicion` 1, `mejoradoId` null, `varianteId` el `characterId`, cono y reliquias vacíos y trazas
  solo las iniciales (nivel 1). Una forma inválida (tipo, campo de más, listas largas) la corta el `ValidationPipe` global con su
  formato de siempre: 400 `{ statusCode, message: string[], error }`.
- `GET /relics/affixes` (público) → `{ principales: [{ grupo, afijo, propiedad, nombre, esPorcentaje, base, paso }],
  substats: [{ …lo mismo, pasosPorMejora }] }`. Valor principal = `base + paso × nivel`; substat = `base × cantidad + paso × mejoras`
  y cada mejora suma de 0 a `pasosPorMejora` pasos.
- Errores nuevos del `PUT`: 404 `{ message, codigo: 'personaje_desconocido' }` (el personaje no está en el catálogo; el
  Trazacaminos va por su id impar) y 400 `{ message: string[], codigo: 'build_invalida', errores: [{ campo, mensaje }] }` con todos
  los problemas juntos. `campo` usa la ranura y el id, no la posición: `nivel`, `ascension`, `eidolon`, `varianteId`, `mejoradoId`,
  `trazas.1102202`, `conoDeLuz.id`, `conoDeLuz.ascension`, `reliquias.BODY.principal`, `reliquias.HEAD.substats.8`,
  `reliquias.HEAD.substats` (tope de substats o de mejoras). Un rechazo no cambia nada. 503 si falla la base o el catálogo.
- **Bloqueos.** Toda transacción que escribe o borra los personajes de un usuario toma su bloqueo de PostgreSQL
  (`pg_advisory_xact_lock`): el `PUT`, `DELETE /player-characters/:id`, sincronizar, verificar (el suyo y el del dueño anterior en un
  traspaso) y desvincular. Va después del bloqueo del UID y de la fila de la cuenta (en el traspaso, después de borrar la cuenta del
  dueño anterior), nunca antes: así no hay interbloqueo con quien desvincula o sincroniza. Un `PUT` con `versionEsperada` de antes de
  una sincronización sigue dando 409 `personaje_cambiado`, porque sincronizar reescribe `updated_at`. Un `ascension: null`
  (personaje o cono) cuenta como ausente.
- `PersonajeVista = { characterId, varianteId, origen, creadoEn, actualizadoEn, sinDatos, nombre, rareza, via, elemento,
  imagen: { icono, vista, retrato }|null, nivel, ascension, eidolon, mejoradoId, trazas: [{ pointId, nivel }],
  conoDeLuz: { id, sinDatos, nombre, rareza, via, imagen|null, nivel, ascension, superposicion }|null,
  reliquias: [{ ranura, id, sinDatos, nombre, rareza, icono, nivel, set: { id, nombre, icono, esPlanar }|null,
  principal: Stat, substats: [Stat & { cantidad, mejoras }] }] }`;
  `Stat = { afijoId, sinDatos, propiedad, nombre, valor|null, esPorcentaje|null }` (valor crudo: 0.0616 es 6,16 %).

## Diseño T7 (decidido por el orquestador)

Especificación visual: `design/personajes-jugador/01-menu-del-juego.html` (elegida). Las reglas de L8 a L19 mandan sobre la
maqueta si difieren. Solo lo del primer PR: **sin** "Agregar personaje", editor ni pantalla de conflicto (T10).

- Feature nueva `web/app/features/player-characters/` (interfaces de la API y del modelo, adaptadores, servicio
  `server-only` con `privateFetch`, acciones, componentes), según la skill `frontend-feature-next`. Contrato: "Contrato de la API".
- **`/cuenta`, pestaña "Juego"**: sin vincular (UID de 9 dígitos), código pendiente (código con botón copiar, pasos para ponerlo en
  la firma, cuándo vence, "Verificar", pedir otro o cambiar el UID), todavía no visible (cuándo reintentar, sin perder el
  código), vinculado (UID, apodo, nivel, última sincronización, "Sincronizar", enlace a Mis personajes, "Desvincular" con
  confirmación que dice qué se borra). Al verificar se avisa cuántos personajes llegaron.
- **`/mis-personajes`** (sesión obligatoria, si no `/ingresar?next=/mis-personajes`): encabezado con conteo y UID,
  "Sincronizar" con cuenta regresiva hasta `proximaEn`, lista con la tarjeta de L19, menú "…" con "Quitar" y su confirmación
  (R23), aviso "Ya no aparece en tu vitrina" si `actualizadoEn` es anterior a `sincronizadaEn` y el origen es Enka, "Sin datos
  todavía", estados vacíos (sin UID, vitrina vacía) con la órbita animada de L10, y Enka caído mostrando la última copia (R14).
- **`/mis-personajes/[characterId]`** (R21, solo lectura): escenario con el personaje al centro y sus 9 ranuras; tocar una abre
  la hoja con el detalle (reliquia con set, nivel, stat principal y substats; cono; árbol de trazas; Eidolones). En móvil, hoja
  modal de L14 y L17 (65 % del alto, fondo quieto) con flechas ‹ ›; en escritorio, panel lateral. Se arma para que T10 le sume
  la edición sin rehacerla. Personaje ajeno o inexistente → `not-found`.
- Enlace "Mis personajes" en el menú del usuario y en la navegación de escritorio, solo con sesión. Al vincular, sincronizar,
  quitar o desvincular se actualizan las páginas.
- Mapear cada `codigo` de error a un mensaje en voseo. `Retry-After` alimenta la espera. Los valores se muestran como el
  juego: enteros para PV, ATQ y DEF, un decimal para VEL y porcentajes, sin redondear hacia arriba.
- Reglas de L9 y L11 a L15: contraste AA, encabezados sin saltos, ningún aviso mueve los controles que se están tocando, y las cuentas
  regresivas no van en regiones `aria-live`.
- Crédito y enlace a Enka.Network en la lista (R26). `metadata` con `robots: noindex` en las páginas privadas.

## Diseño T9 (aprobado por el usuario, L26)

Cubre R27-R32. Sin migración: las tablas del primer PR ya alcanzan.

### Rutas

- `PUT /player-characters/:characterId` → 200 `{ personaje: PersonajeVista }`, tanto al agregar como al editar. Reemplaza el
  personaje entero, así que repetir el mismo pedido da el mismo resultado. Exige sesión; no exige UID vinculado (R27).
- `GET /relics/affixes` → `{ principales, substats }` con `grupo`, `afijo`, `propiedad`, `nombre`, `esPorcentaje`, `base`, `paso` y
  `pasosPorMejora` (solo substats). Público, como el resto del catálogo. Hoy ninguna ruta expone estos datos y sin ellos
  el editor (T10) no puede recorrer los valores posibles (R39).

### Cuerpo del PUT

Usa los nombres de `PersonajeVista`. Solo `nivel` es obligatorio (R28):

    { nivel, ascension?, eidolon?, mejoradoId?, varianteId?,
      trazas?: [{ pointId, nivel }],
      conoDeLuz?: { id, nivel, ascension?, superposicion? } | null,
      reliquias?: [{ ranura, id, nivel, principal, substats?: [{ afijoId, cantidad, mejoras }] }] }

- El set y la rareza salen del `id` de la pieza, y `principal` es el `afijoId`. El cliente nunca manda valores calculados.
- `cantidad` y `mejoras` son los de `SubstatVista`: `cantidad` incluye la aparición inicial (1 a 6) y `mejoras` son los pasos. El
  "0 a 5" de L24 es `cantidad - 1` y solo existe en la pantalla.
- Si falta: `ascension` es la menor que admite ese nivel; `eidolon` 0; `superposicion` 1; `mejoradoId` null; `varianteId` el
  `characterId`; cono y reliquias vacíos; trazas, solo las iniciales.

### Reglas (función pura `validarBuild(cuerpo, catalogo)`, sin base ni Nest)

| Dato | Regla | Fuente |
|---|---|---|
| Personaje | Existe en el catálogo; si no, 404 `personaje_desconocido`. El Trazacaminos va por su id impar | catálogo |
| `varianteId` | El mismo id o, solo en el Trazacaminos, el par siguiente | `trailblazer.ts` |
| Nivel y ascensión | A0: 1-20, A1: 20-30, A2: 30-40 … A6: 70-80. Vale también para el cono | constante nueva: la base no lo tiene |
| `mejoradoId` | null, o 1 si el personaje tiene nodos con prefijo `1<id>` (hoy, 10 personajes) | árbol de trazas |
| Trazas | De ese personaje y de esa versión, sin repetir, nivel 1 a `max_level`, con el nivel y la ascensión de `levels[n-1]` alcanzados y sus `pre_points` presentes | árbol de trazas |
| Trazas iniciales | Las de requisito 0 en nivel y ascensión y sin previas: si no llegan, se guardan en nivel 1, como las manda Enka | árbol de trazas |
| Cono | Existe, misma `path` que el personaje, superposición 1-5 | catálogo |
| Reliquia | Una por ranura; el `type` de la pieza es la ranura; nivel 0 a `maxLevel` (6, 9, 12 o 15 según rareza) | catálogo |
| Stat principal | Pertenece al `mainAffixId` de **esa pieza** (hay 5 piezas de 4 estrellas con grupo propio) | catálogo |
| Substats | Pertenecen a su `subAffixId`, sin repetir y de propiedad distinta a la principal | catálogo |
| Mejoras | Con `total = iniciales + ⌊nivel / 3⌋` (iniciales: 4, 3, 2 y 1 para 5, 4, 3 y 2 estrellas): hasta `min(4, total)` substats, y la suma de `cantidad - 1` no pasa de `total - min(4, total)` | regla del juego |
| Pasos | `mejoras` entre 0 y `step_num × cantidad` | catálogo |

- Para comparar principal y substat se quita el sufijo `Base` del principal: el catálogo guarda `CriticalChanceBase` en uno y
  `CriticalChance` en el otro. Comparados tal cual, se aceptaría PROB. CRIT repetida.
- El tope de mejoras es exacto. Una pieza de 5 estrellas empieza con 3 o 4 substats y a +15 termina con 4 mejoras (empezó con 3) o
  5 (empezó con 4): las dos existen y con cuántos empezó se deduce del total. Con 6 se rechaza.
- Menos mejoras o substats que los del juego es una carga incompleta y se acepta (R28). El editor (T10) avisa cuántas mejoras
  faltan, sin impedir guardar.
- Una pieza, un cono o un afijo que todavía no está en el catálogo no se puede validar: se rechaza diciendo cuál es.

### Errores

400 `{ message: string[], codigo: 'build_invalida', errores: [{ campo, mensaje }] }`, con **todos** los problemas juntos: el aviso
del editor muestra el conteo y lleva a cada uno (L18). `campo` usa la ranura y no la posición: `nivel`, `ascension`,
`trazas.1102202`, `conoDeLuz.id`, `reliquias.BODY.principal`, `reliquias.HEAD.substats.8`. Una forma inválida (tipo equivocado,
campo de más) la corta antes el `ValidationPipe` global con su formato de siempre; el editor no debería provocarla.

### Guardado y concurrencia

- `RepoTx.guardarManual(userId, personaje, ahora)`: personaje y reliquias con origen `manual`; `created_at` se conserva y
  `updated_at` cambia (R31, R32). Comparte la escritura con `reemplazarPorEnka`; solo cambia el origen.
- `RepoTx.bloquearPersonajes(userId)`: `pg_advisory_xact_lock` por usuario, tomado por todo lo que escribe o borra personajes (PUT,
  DELETE, sync, `verify`, conflictos y desvincular), siempre después de los bloqueos de UID y de cuenta. En un traspaso, el del
  dueño anterior se toma después de borrar la fila de su cuenta. Hoy un PUT simultáneo con un sync podría chocar
  con la clave única (500) o perder la edición manual.
- Un conflicto guarda el `updated_at` de la versión manual que se comparó. Al elegir "Usar la de Enka" tiene que ser el mismo; si
  no, 409 `conflicto_vencido`. Hoy se pisaría una edición hecha después de la comparación.
- El catálogo se lee y se valida antes de abrir la transacción. Sin límite de pedidos propio: hay como mucho una fila por
  personaje del catálogo, y las listas del cuerpo tienen tope.

### Pruebas

- `validarBuild`: un caso por fila de la tabla, con sus bordes, y los 8 personajes de `enka-showcase.json` aceptados sin errores.
- HTTP: agregar sin UID, editar uno de Enka (pasa a manual y conserva `creadoEn`), varios errores juntos, un rechazo no cambia
  nada, sin sesión 401, personaje de otra cuenta intacto. `auth/rutas.spec.ts` suma la ruta.
- Sync y conflictos: un manual no se pisa, y editar después de comparar vence el conflicto.
- PostgreSQL real (base descartable): dos PUT simultáneos y PUT contra sync, sin 500 y sin reliquias mezcladas.

Risk: items 1 (reemplaza datos guardados del jugador), 3 (cambia el guardado que usan sync y conflictos) y 4 (concurrencia): lleva
verificador independiente.

## Diseño T10 (aprobado por el usuario, L30)

Cubre R27-R42. Visual: `design/personajes-jugador/01-menu-del-juego.html`; L8 a L28 mandan sobre la maqueta si difieren.
Se entrega en tres partes que se prueban y commitean por separado.

### Rutas

- `/mis-personajes/agregar`: selector por retrato con filtros de vía, elemento y rareza (R36). Uno que ya está guardado dice "Ya lo
  tenés" y abre su edición (R27). Entrada: botón "Agregar personaje" en la lista y en su estado vacío, también sin UID.
- `/mis-personajes/[characterId]/editar`: el editor. Si el personaje está guardado lo edita; si no, lo agrega. Fuera del
  catálogo, `not-found`. Va en ruta propia para que la vista de solo lectura no cargue el editor ni su aviso de salida.
- La vista actual suma el botón "Editar". Las tres exigen sesión y llevan `noindex`.

### Estado y reglas en la web

- `CharacterDraft` y un reducer puro (`utils/draft.ts`), aparte de las props: un `router.refresh()` no pisa lo editado. Se
  reutilizan `SLOT_ORDER`, `ModalDialog` (hoja de 65 % en móvil), el panel lateral de escritorio y las flechas ‹ ›.
- Las reglas de "Diseño T9" se repiten en `utils/build-rules.ts` para que la pantalla no ofrezca nada imposible. El servidor sigue
  decidiendo: un `build_invalida` lleva cada `campo` a su ranura. Un mismo juego de casos corre en los dos lados y evita que se separen.
- Personaje nuevo: nivel 80, ascensión 6, Eidolón 0, trazas al máximo (R40) y lo recomendado. **Hoy ningún personaje tiene build
  recomendada cargada**: arranca con cono y reliquias vacíos, y lo dice (R37).

### Paneles

| Panel | Comportamiento |
|---|---|
| Nivel | - y +, número escribible (L12) y saltos 20 a 80. En un nivel compartido por dos ascensiones (20, 30 … 70) se elige "Sin ascender" o "Ascendido" |
| Eidolones | 0 a 6; tocar el activo más alto lo baja |
| Trazas | Tocar un nodo lo sube o baja respetando requisitos y previas; "Todas al máximo". Bajar de nivel recorta lo que ya no se alcanza, y el aviso queda mientras sea cierto (L11) |
| Cono | Solo los de su vía (`GET /light-cones?path=`), nivel, ascensión como arriba, superposición 1 a 5, quitar |
| Reliquia | Set, rareza (5 por defecto; 2 a 5), nivel con el tope de la rareza, principal según la pieza, hasta 4 substats |
| Substat | - y + recorren los valores posibles; "Mejoras" de 0 a 5 (`cantidad - 1`, L24). Muestra "Mejoras 3 de 5" y "Te faltan 2 mejoras por cargar" sin impedir guardar (L26) |
| Copiar | Piezas de esa misma ranura de otros personajes guardados; la copia es independiente (R41) |

- **No están en la maqueta:** "Versión mejorada", solo en los 10 personajes que la tienen, prendida al agregar; al cambiarla las
  trazas pasan a los nodos equivalentes. En el Trazacaminos, elegir masculino o femenino; al agregar toma el de otro
  Trazacaminos guardado, o el masculino.
- Hay sets con dos piezas de la misma ranura y rareza (4 estrellas): se usa la de más stats principales posibles, y una
  guardada conserva su `id` mientras no se cambie el set ni la rareza.
- Cambiar la rareza conserva los substats y ajusta nivel y mejoras a lo que admite; si algo se recorta, lo avisa.

### Datos

- Piezas: `GET /relics` (806, 138 KB) ya trae ranura, rareza y grupos; con `/relics/sets` y `/relics/affixes` alcanza. El servidor lo
  compacta y lo pasa solo a la ruta de edición. Se cachea como el resto del catálogo.
- Build recomendada: el cono y los sets salen por id; el stat principal se busca por `propiedad` en el grupo de la pieza.

### Guardar y salir

- "Guardar" llama a una acción que hace el `PUT`. Deshabilitado solo mientras guarda. Si falla (400, 503 o red) no se pierde nada y se
  puede reintentar. El aviso de problemas es plegable y lleva a cada uno (L18). Al guardar: "Ver en Mis personajes" (L16).
- Si el personaje venía de Enka, se avisa antes de guardar que pasa a ser manual (R31).
- Salir con cambios pide confirmar (R35), con `UnsavedChanges` del panel de admin movido a `core/`. Límite conocido: donde el
  navegador no lo permite, el botón "atrás" sale sin preguntar; enlaces, recargar y cerrar la pestaña sí preguntan.

### Diseño T10c (reemplaza a los conflictos, L54)

- Al sincronizar (y en cualquier otro camino que hoy guarde lo de Enka, como `verify`), un personaje manual que llega de Enka se
  reemplaza entero (personaje y reliquias) y pasa a `enka`, dentro de la misma transacción y con `bloquearPersonajes`.
- Un personaje manual que no está en la vitrina no se toca. Si Enka falla o su personaje no se puede leer, tampoco se toca nada de él.
- La respuesta cambia `conflictos` por `reemplazados: { characterId, nombre }[]`: los manuales cuya build era distinta. Si era igual,
  solo cambia el origen y no se avisa.
- Se quitan la ruta `POST /game-account/conflicts/:characterId`, el guardado en Redis de los conflictos, sus errores y su código en la web.
- Web: el aviso de la sincronización nombra los reemplazados ("Enka reemplazó lo que habías cargado a mano en: …"), sin mover controles (L11).

### Diseño T13

- Guardar: sin cambios sobre algo ya guardado (`clean`) el botón queda apagado igual que tras guardar, con el texto "Sin cambios".
  Un personaje nuevo sin guardar (`new`) se puede guardar siempre.
- - y + de un substat: recorren los pasos de la cantidad de mejoras actual; recién en el último (o el primero) pasan a la cantidad
  siguiente (o anterior), al primer valor que se **muestre** distinto en esa dirección. Nunca + baja las mejoras ni - las sube, ni un
  toque deja el mismo número a la vista. Siguen el tope de la pieza (L50) y Re Pág / Av Pág.
- Mantener apretado: ningún - o + del editor abre el menú del navegador ni selecciona texto; los de nivel (`LevelField`) también repiten.
- Copiar el set completo: elegir un personaje guardado con reliquias copia todas sus piezas al borrador. Las ranuras que el otro
  no tiene quedan como estaban. Si se pisan piezas ya puestas, se dice antes cuáles. Nada se guarda hasta "Guardar".
- Aviso al editar uno de Enka: pasa a ser manual y la próxima sincronización lo vuelve a reemplazar si sigue en la vitrina.

### Diseño T14 (correcciones de L61 y L62)

- - y + (`StepButton`): con el dedo, apoyar no cambia nada. Un toque aplica un paso al soltar; mantener apretado aplica el primero al
  cumplirse la espera y repite; si el navegador cancela el gesto (deslizar la pantalla) antes de la espera, no se aplica nada. Con mouse
  sigue aplicando al apretar. Teclado y clic virtual (lector de pantalla), con o sin `pointerdown` antes: exactamente un paso.
- `reemplazados` suma `via` y la web nombra con `characterName`, como el resto: "Trazacaminos (Armonía)", nunca `{NICKNAME}`.
- PUT repetido: si `versionEsperada` no coincide pero lo guardado es manual e igual a lo pedido (`sonIguales` y la misma variante),
  responde 200 con lo guardado, sin escribir ni cambiar `updated_at`. En cualquier otro caso sigue el 409 `personaje_cambiado`.
- Copiar el set: al aparecer la confirmación el foco va a su encabezado, y al volver, a la fila del personaje elegido.
- El aviso de la copia y "Deshacer" se quitan al guardar solo si el borrador no cambió desde que se mandó.
- La nota "Copiaste la pieza de…" se muestra solo mientras la ranura tenga esa copia.

### Accesibilidad y pruebas

- Botones de 48 px, todo con teclado, foco de vuelta a la ranura, contraste AA y ningún aviso mueve los controles (R42, L9, L11).
- Tests del reducer, las reglas, los valores posibles, los adaptadores, las acciones y el render. Capturas a 390 y 1280 px. Cada
  parte cierra con prueba manual del usuario.

Risk: T10a y T10b, ninguno alto (el servidor valida todo; mover `UnsavedChanges` cubre al admin con sus tests). T10c, items 1, 3 y 4
(cambia el guardado de conflictos): lleva verificador independiente.

## Log

- L1 (2026-12-29): pedido original: "ya esta todo en desarrollo vamos con la especificacion". Decisiones de la entrevista en "Decisiones del usuario" de la especificación.
- L2: el usuario aprobó: "ya escribi en la bio el codigo y podes comenzar con las especificaciones". Dio su UID y permiso para consultarlo: no se guarda en el repositorio.
- L3 (2026-12-29): firma `AM-7K4P2X` puesta por el usuario: ausente a los 68 s de empezar a consultar y visible a los 135 s, idéntica a lo escrito. T1 cerrada.
- L4 (2026-12-29): T2 y T3 hechas y verificadas por el orquestador: 1507 tests de backend, tsc 0, lint OK, `migration:check` OK; las 4 tablas ya están en la base de desarrollo. Sin comprobar contra Enka real: cómo responde un perfil oculto. Los personajes vacíos se tratan igual que `mostrados: false`.
- L5 (2026-12-29): T4 y T5 hechas (gentle-ai-worker) y verificadas por el orquestador: 1632 tests de backend (13 de PostgreSQL real se saltean sin `PG_TEST_URL`; el worker los corrió contra una base descartable, ya borrada), tsc 0, lint OK. Códigos de error agregados: `cuenta_ya_vinculada`, `cuenta_no_vinculada`, `cuenta_cambio`.
- L6 (2026-12-30): T1-T5 commiteadas por el usuario (aa4c4e2, 139a5f8, d0963bb) y sync corrido: 48 substats (rarezas 2 a 5), ninguna reliquia sin grupo.
- L7: T6, `design/personajes-jugador/`: `01-menu-del-juego.html` (ranuras alrededor del personaje y selector en hoja inferior), `02-paso-a-paso.html` (11 pasos guiados) y `03-hoja-de-build.html` (filas editables en el lugar). Editor interactivo solo con Seele y piezas de 5 estrellas. Tope de mejoras del diseño: 4 + ⌊nivel/3⌋ en 5 estrellas. Falta que elija el usuario.
- L8 (2026-12-30): comentario del usuario sobre la 01 (i319tcjx): "en la base de datos tenemos guardado el icono de los personajes [...] capaz aca conviene usar este en lugar de la imagen banner". La lista pasa a filas con `icon` a 56 px más cono y reliquias. Regla para T7 y T10: en listas, selector y conflictos se usa `icon`; el retrato grande queda solo para el centro del editor.
- L9 (2026-12-30): accesibilidad en las maquetas: conteos de filtros sin opacidad (01 y 03, 5,79:1) y encabezados sin saltos en la 03. Igual en la 01 (comentario 3f0s93p3). Regla para T7 y T10: comprobar contraste AA y orden de encabezados en las pantallas reales.
- L10 (2026-12-30): comentario sobre la 01 (6ssmrapx): "haz que el circulo exterior con el punto tenga una animacion de rotacion". Aplicado en los estados vacíos: 16 s por vuelta, lineal, solo con `prefers-reduced-motion: no-preference`. Pasa a T7.
- L11 (2026-12-30): comentario sobre la 01 (t7hi67wm): "este meno capaz conviene colocarlo debajo e los botones de + y -, ya que cuando estamos disminuyendo el nivel este hace que la interfaz salte y es incomodo". Aplicado en Nivel (debajo de los controles) y en Trazas (reemplaza a la ayuda con alto fijo). Regla para T10: un aviso nunca mueve los controles que se están tocando. Mejora para T10: el aviso de trazas bajadas se borra con el toque siguiente; tiene que quedar mientras sea cierto.
- L12 (2026-12-30): comentario sobre la 01 (lanbxm8o): "aca estaria bueno que el numero 70, tambien se pueda escribir para no hacerlo tan tedioso". El nivel de personaje, cono y reliquia es un campo numérico entre - y +. Reglas para T10: se aplica con Enter o al salir, nunca a medio escribir (escribir "7" de "70" no baja trazas); fuera de rango se ajusta al límite; vacío vuelve al valor anterior; tocar + o Guardar justo después no pierde ni el número ni el toque; cada toque selecciona todo el número.
- L13 (2026-12-30): comentario sobre la 01 (b7w6koyw): "Este meno en movil capaz es mejor hacer que ocupe un poco mas alto en pantalla dejando por detras al personaje con sus reliquias un poco visible". En móvil la hoja pasa de 390 a 507 px y tapa la parte baja del personaje; se ven el retrato y las dos primeras filas de ranuras. Agregado: flechas anterior y siguiente en la hoja para recorrer todas las piezas sin cerrarla. Lo tapado queda `inert`.
- L14 (2026-12-30): comentario sobre la 01 (00a2qpl4): "este salto que ocurre cuando desplegamos el menu vertical al seleccionar una reliquia no deberia de hacerlo, lo mejor que podriamos hacer es que se comporte como un modal para que no afecte a la UI". Reemplaza el escenario compacto de L13: en móvil la hoja (489 px) es un modal superpuesto con velo; el fondo queda idéntico e `inert`. Cierra con la X, tocando afuera o Escape, y el foco vuelve a la ranura. "Guardar" sigue disponible. Escritorio sin cambios (panel lateral).
- L15 (2026-12-30): comentario sobre la 01 (y2ivqwdz): "este mensaje pierde jerarquia al tener un tamaño de fuente chico. Capaz seria mejor hacer que sea de un tamaño mas grande pero no tanto". El plazo del conflicto va a 16 px con el tiempo a 18 px, y la explicación aparte a 14 px. La cuenta regresiva no va en una región `role="status"`: un lector de pantalla la anunciaría cada segundo.
- L16 (2026-12-30): comentario sobre la 01 (7wolb01z): "el texto mis personajes deberia reflejar que es un enlace, para que si el jugador quiera ir a ver como quedo pueda clickear aca sin problemas". El aviso de guardado lleva el enlace "Ver en Mis personajes". Regla para T10: lleva a `/mis-personajes` con ese personaje a la vista.
- L17 (2026-12-30): comentario sobre la 01 (me35hbnl): "Vuelvo a insistir que ocupe un poco mas de alto en la pantalla, alrededor de 60px mas". La hoja en móvil pasa de 489 a 549 px (65 % de un alto de 844 px); reemplaza la medida de L14. Para T10: proporcional al alto de la pantalla, no fija.
- L18 (2026-12-30): comentario sobre la 01 (0wx3y79l): "si este mensaje no se puede ocultar la navegacion sobre la pagina es un poco molesta. lo mejor seria poder ocultarla pero sin perder que el error existe". El aviso se pliega a una línea con el conteo y "Ver"; se pliega solo al ir a un problema, el conteo baja al corregir y tocar "Guardar" lo vuelve a abrir. Nunca se cierra del todo mientras haya errores.
- L19 (2026-12-30): comentario sobre la 01 (1cpvc7yl): "se ve bien pero es demasiada informacion sobre una carta [...] en el segundo prototipo de diseño que hiciste se ve bastante bien podemos usar ese". La lista usa la tarjeta de la 02 (ícono de 72 px, nombre, nivel, Eidolón, cono, estrellas y origen), sin las reliquias; reemplaza las filas de L8. Las reliquias se ven al abrir el personaje.
- L20 (2026-12-30): handoff de `design/personajes-jugador/01-menu-del-juego.html` (elegida; la 02 y la 03 quedan como alternativas). Se implementa en dos partes: T7 (primer PR) y T9-T10 (segundo PR).
- L21 (2026-12-30): T7 hecha (gentle-ai-worker) y verificada por el orquestador: web 1590 tests, tsc 0, lint OK, capturas a 390 y 1280 px con API simulada. Diferencias aceptadas con la maqueta: insignias `+15` en las ranuras (no hay estados de edición todavía), botones en línea en lugar de barra fija (ya existe la navegación inferior), "Torso" como en el resto del sitio. A corregir: el centro usa la ilustración completa en vez del retrato de la maqueta, y Trazas dice "rastros".
- L22 (2026-12-30): T8, gentle-ai-verify: `pass` en todos los grupos, sin defectos que bloqueen; las 13 pruebas de PostgreSQL real pasan y la migración sube y baja bien. Corregido: una firma con `<3` u otros signos ocultaba el código, y también los caracteres invisibles al pegar. Corregido en T7: el centro usa `imagen.vista` y "trazas". Aceptado sin cambio: no hay tope global de consultas a Enka (frenan el límite por UID, los 10 códigos por hora y la pausa ante un 429); si Enka falla, ese UID espera hasta un minuto. Verificación: backend 1635 y web 1590 tests, tsc 0, lint OK.
- L23 (2026-12-30): prueba manual del usuario con su UID real: vincular, verificar (algo más de 2 min), reliquias, cono, trazas, Trazacaminos masculino, sincronizar, "ya no aparece en tu vitrina", desvincular y las flechas en el celular funcionan. Correcciones pedidas y hechas: el Trazacaminos mostraba `{NICKNAME}` (ahora "Trazacaminos (Armonía)"); "en escritorio hay suficiente espacio como para tener 2 elementos por columna" (dos columnas desde `lg`); las mejoras de un substat contaban la aparición inicial (ahora `count - 1`, "Sin mejoras" si es 0); al quitar "la ui pega un salto al principio" (el aviso ocupa el lugar de la tarjeta y el foco no mueve la pantalla, medido a 390 y 1280 px). La ayuda de Sincronizar avisa que Enka tarda unos 3 minutos. Web: 1595 tests, tsc 0, lint OK.
- L24: regla para T9 y T10 por L23: en el editor "Cantidad de mejoras" va de 0 a 5 y no de 1 a 6, y el tope a +15 es de 5 mejoras (4 si la pieza empezó con 3 substats), no "9". Sin probar todavía: cómo responde Enka con el perfil oculto.
- L25 (2026-12-31): pedido del usuario: "dale vamos primero con su diseño". Comprobado contra la base local (96 personajes, 174 conos, 806 piezas, 48 substats): todos los nodos de trazas traen su requisito en `levels`, y los 8 personajes de `enka-showcase.json` cumplen las reglas de nivel, trazas, cono y mejoras de "Diseño T9". Seis personajes (1014, 1015, 1508, 1509, 1514, 1515) no tienen Eidolones en el catálogo: el Eidolón se valida solo de 0 a 6.
- L26 (2026-12-31): sobre el tope de mejoras: "si corregila porque conocemos ese limite, si te falto rellenar alguna informacion importanto o critica no olvides en preguntar". Diseño T9 corregido y aprobado; regla nueva para T10: avisar cuántas mejoras faltan sin bloquear el guardado.
- L27 (2026-12-31): T9 hecha (gentle-ai-worker) y verificada por gentle-ai-verify: R27-R34 cumplen, 56 cuerpos mal formados sin ningún 500 y sync, verify y listar sin cambios (los tests anteriores pasan). Defecto encontrado y corregido: DELETE y el traspaso de UID borraban sin el bloqueo por usuario, y un PUT simultáneo daba 500 o 503. El orden de bloqueos del traspaso lo revisó el orquestador. Los 96 personajes del catálogo y las 10 versiones mejoradas validan con todas las trazas al máximo. Falta la prueba manual, que se hace con el editor (T10).
- L28 (2026-12-31): dos jueces ciegos sobre T9, pedidos por el usuario: APPROVED, sin hallazgos graves. Corregidas las tres observaciones menores con su aprobación ("SI porfavor"): el error de cono de otra vía mostraba `{NICKNAME}` en el Trazacaminos; una lista donde va un objeto la corta ahora el `ValidationPipe`; y el CI corre los tests con PostgreSQL real (`pnpm test:pg`), que antes se salteaban.
- L29 (2026-12-31): pedido del usuario: "podes empezar con la t10". Mapa de la web y la maqueta hecho (gentle-ai-explore). Comprobado: `character_builds` y `character_main_stats` están vacías, así que ningún personaje tiene build recomendada; `GET /relics` alcanza para elegir piezas; los conflictos no se pueden volver a leer después de recargar. T10 se divide en T10a, T10b y T10c.
- L30 (2026-12-31): el usuario va a cargar builds recomendadas desde el panel "para poder probar bien el flujo completo" y dio el visto bueno a la T10a: "dale cuando te avise que termine de agrear lo cambias junto la t10a". Empezar T10a **recién cuando avise**, y corregir ahí también "Crear un administrador" del `README.md` (dice que no hay registro público y no menciona `--usuario`).
- L31 (2026-12-31): pedido del usuario, con capturas: "en la pantalal de administracion el header no es el mismo que la pagina principal lo mejor seria dejarlo igual tanto para clientes como para administradores, con la sutileza que el nombre arriba a la derecha se vea distinta para indicar que este es un administrador". El enlace "Panel" del menú de la cuenta ya lo ve y queda igual. Propuesta aceptada ("si podes corregirlo estaria bueno"), en commit aparte y antes de T10a: (1) `SiteHeader` también en `/admin`, sin `PanelHeader`; (2) "Contenido" y "Tier list" del panel en una barra fina debajo, solo en `/admin`; (3) botón del administrador con fondo dorado suave, escudo y etiqueta "Admin", sin depender solo del color; (4) `UnsavedChanges` pasa a `core/` y cubre encabezado, buscador y "Cerrar sesión"; (5) la navegación no corta "Calculadora" cerca de 1070 px. Empezar cuando avise que terminó de cargar builds.
- L32 (2026-12-31): propuestas del usuario para el editor de builds del panel, anotadas en el backlog como US-26 (elegir varios ornamentos o conos y darles S/A/B) y US-27 (combinar sets, "Pionero + Flex"): "si lo podes dejar anotado para cuando termines estas Us". Al cerrar la US-16, empezar por su prototipo; sin código hasta que lo apruebe. Tener presente la US-27 en T10b: la build recomendada podría dejar de ser un solo set. Aparte, corregido el nombre del set 127 y sus piezas, que mostraban `{F#ra}{M#r}`; en la base se corrige con `pnpm sync --desde relics`, que corre el usuario.
- L33 (2026-12-31): builds cargadas (17 personajes, 172 recomendaciones): "Ya agrega unas 14 builds a personajes hago el commit y podes comenzar". T10-0 hecha y verificada por gentle-ai-verify en un navegador real con API simulada, y a mano por el usuario con su sesión. Defecto encontrado y corregido: tocar la confirmación cerraba el menú de la cuenta, y ocultaba el error si fallaba el cierre de sesión. Verificación: web 1652 tests, tsc 0, lint OK. Entre 1024 y 1279 px el buscador es solo la lupa, en todo el sitio. Regla para T10a por su comentario ("fue buena dejar el header como en desktop para no tapar o tener los 2 menus de publicar y el navbar, puede llegar a ser molesto"): una pantalla con barra de guardar propia no muestra la navegación inferior en el celular.
- L34 (2027-01-01): T10a hecha y verificada en dos pasadas por gentle-ai-verify, en un navegador real con API simulada. Tres defectos encontrados y corregidos con tests: (1) un personaje guardado que la web no podía leer se abría como nuevo y guardarlo habría borrado sus reliquias: ahora el editor muestra error; (2) en el celular la hoja tapaba los errores, el acceso para iniciar sesión y "Ver en Mis personajes": ahora van en su pie, y "N cosas por corregir" lleva a la lista; (3) el aviso de trazas recortadas dura hasta recuperarlas, también al volver a subir el nivel, y no culpa al nivel de ahora. Sin probar en navegador: el aviso de salida en `/admin` (cubierto por tests). Pendiente menor: la página de error de (1) dice que no se pudo comunicar con el servidor. Pedido del usuario: "hacemos commit para correr lo jueces".
- L35 (2027-01-01): evaluadas otras fuentes por pedido del usuario. HoYoLAB (`node-hoyolab`) descartado: la cookie pasaría por el servidor aunque no se guarde, y no declara los stats de las reliquias. Importar el `.json` de reliquary-archiver es viable, pero el usuario decidió no sumarlo: "sigamos con el enfoque actual" (Enka y carga manual).
- L36 (2027-01-01): el usuario commiteó T10-0 y T10a (68480f6, a4cf793, 313b9f5) y corrieron dos jueces: 2 hallazgos graves y 8 menores. La sesión se cerró por error mientras se corregían, sin haberlos anotado y sin cambios guardados; se vuelven a correr los jueces sobre c2e7b8d..313b9f5. Cada hallazgo se anota acá antes de corregirlo.
- L37 (2027-01-01): prueba manual de T10a por el usuario: "al seleccionar un personaje para agregar e ir a guardarlo no veo la build recomendada establecida aca habiamos quedado con que se iba a colocar por defecto esta y que el usuario si tenia algo distinto lo pudiera editar" y "al querer editar no puedo realizar ningun cambio por alguna razon, lo unico que puedo cambiar es su nivel y en este caso como es el trazacaminos el genero." (Trazacaminos Preservación guardado, Nv 80). La build recomendada está en T10b según el plan aprobado; lo segundo se reproduce con gentle-ai-verify.
- L38 (2027-01-01): juez A (segunda ronda, c2e7b8d..313b9f5): sin graves. JD-A-001 WARNING: tras guardar no hay `revalidatePath` ni `router.refresh`, y "atrás" muestra la lista o la ficha vieja (`CharacterEditor.tsx:201`, `save-character.action.ts:36`). JD-A-002 SUGGESTION: `isNew` sale del `stored` inicial; tras guardar uno nuevo sigue diciendo "Agregar personaje" y el aviso de "sin build recomendada", y a uno existente le dice "Empezás con el personaje al máximo" (`CharacterEditor.tsx:81`, 347, 241, 400). JD-A-003 SUGGESTION: `startedEmpty` mira `catalog.recommendedConeId` y no el `recommendedId` filtrado por vía: si el cono recomendado no es de su vía arranca vacío sin avisar (R37) (`CharacterEditor.tsx:241`). JD-A-004 SUGGESTION: cerrar sesión con cambios en el editor dice "Vas a perder los cambios sin publicar." (copia del admin) (`AccountMenu.tsx:22`).
- L39 (2027-01-01): juez B (segunda ronda): sin graves. JD-B-001 WARNING: el PUT se arma con lo cargado al abrir; si mientras tanto se sincroniza desde Enka en otra pestaña, guardar borra o revierte sus reliquias sin aviso y lo vuelve manual (no hay control de versión; T10c todavía no existe) (`character-draft.ts:66`, `player-characters.service.ts` guardar). JD-B-002 = JD-A-002. JD-B-003 = JD-A-004. JD-B-004 SUGGESTION: `/mis-personajes/0/editar` muestra "servidor no disponible" en lugar de not-found (`ID_PATTERN` acepta 0) (`editar/page.tsx:15`). Resultado de la ronda: 0 graves, 2 advertencias (JD-A-001, JD-B-001) y 4 sugerencias distintas (JD-A-002/B-002, JD-A-003, JD-A-004/B-003, JD-B-004). Sin graves no hay ronda de corrección obligatoria; las menores se corrigen con aprobación del usuario.
- L40 (2027-01-01): L37 NO reproducido por gentle-ai-verify en Chromium real (1280, 1366, 1920, 800 y 390 px; Trazacaminos 8003 y 8004 con datos reales del catálogo): Cono, Trazas y Eidolones abren su panel, los cambios quedan "Editada" y Guardar llega al servidor. 461 tests pasan; los de render son HTML estático y no pueden detectar clics. Hipótesis sin confirmar: (1) la captura tiene abierta "Pies", y las reliquias son de solo lectura hasta T10b; (2) el personaje guardado rompe una regla local (p. ej. una traza sin su previa) y cada guardado queda frenado con "Corregí estas N cosas"; cambiar el nivel recorta trazas y puede destrabarlo, lo que encaja con "solo puedo cambiar el nivel". Falta el texto de la barra de guardado del usuario. La imagen del cono es el ícono real del cono, no un bug.
- L41 (2027-01-01): respuesta del usuario: "Los niveles, eidolones,conos de luz, trazas funcionan correctamente(deja cambiar y guardar los cambios), hay un error silencioso en como se estan cargando las builds recomendadas en los personajes que se cargan a mano, no figura ninguna reliquia y cuando le hago click para querer editarlo no muestra la interfaz." T10a funciona; lo que falta (reliquias recomendadas y su editor) es T10b. Elige corregir JD-B-001, JD-A-001, JD-A-002/003/004 y JD-B-004 (tarea T12; primero se llamó T10a-J). Decisión del orquestador para JD-B-001: el PUT suma un campo opcional `versionEsperada` (`actualizadoEn` leído al abrir, o `null` si no estaba guardado); dentro de la transacción, después de `bloquearPersonajes`, si no coincide responde 409 `personaje_cambiado` y no escribe; sin el campo se comporta como antes. Risk: item 4 (concurrencia): lleva verificador independiente.
- L42 (2027-01-01): T12 implementada por gentle-ai-worker (sin commit): 409 `personaje_cambiado` con `versionEsperada` opcional, chequeado después de `bloquearPersonajes` y comparado en milisegundos; "Recargar la página" en la barra y la hoja; `router.refresh()` tras guardar solo con el editor abierto (no `revalidatePath`, por el error.tsx de L34 de US-24); encabezado e intro según lo guardado; cono recomendado filtrado por vía para el aviso; cerrar sesión dice "sin guardar" en el editor; `/mis-personajes/0` y ceros a la izquierda dan not-found. Worker: lint, tsc, build, backend 1814 y web 1010 + admin 406 en verde; el test con PostgreSQL real no corrió. Nota: toda sincronización reescribe `updated_at`, así que un editor abierto recibe 409 después de sincronizar (conservador, a propósito). Pendiente: verificador independiente con base descartable y prueba manual del usuario.
- L43 (2027-01-01): incidente del verificador de T12: al correr `pnpm lint` en su copia de /tmp, pnpm reescribió 15 accesos de `backend/node_modules/.bin` y `web/node_modules/.bin` (vitest, tsc, nest, next, eslint, prettier, typeorm…) para que apunten a esa copia; se rompen cuando se borre. Reparación al terminar el verificador: `pnpm install --offline --frozen-lockfile` en la raíz y comprobar que `grep -l gpLeGAuS backend/node_modules/.bin/* web/node_modules/.bin/*` quede vacío.
- L44 (2027-01-01): T12 verificada por gentle-ai-verify con PostgreSQL descartable: los seis hallazgos resueltos; 15 vueltas de dos PUT con la misma versión dan siempre un guardado y un 409, sin mezclar; microsegundos sin desajuste. Reparado el incidente de L43 (`pnpm install --offline --frozen-lockfile --force`; el install común no regeneraba los accesos; los 15 responden y ninguno apunta a /tmp; `git status` sin cambios). Sus tests de carrera se perdieron con la copia y se reescribieron en `player-characters.repo.pg.spec.ts` (fracciones de segundo escritas por SQL, dos PUT con la misma versión, dos altas con `null`, sincronizar entre abrir y guardar): PG 38/38, lint, prettier y tsc en verde. Regla nueva para verificadores: no correr `pnpm` dentro de copias temporales.
- L45 (2027-01-01): segundo gentle-ai-verify (Risk item 4, sin pnpm) sobre los tests de carrera nuevos: S1 cumplida. PG 38/38 cuatro veces; con el chequeo quitado fallan 4 tests y con el chequeo antes de `bloquearPersonajes` fallan las 2 carreras, así que prueban el orden candado → chequeo. El test de sincronizar no pasa en falso (la segunda sincronización reescribe `updated_at`). Brecha aplicada: la carrera con `null` ahora exige que el perdedor sea 409 `personaje_cambiado` y que fila y reliquia sean del ganador; las dos carreras comprueban `getStatus() === 409`.
- L46 (2027-01-01): prueba manual de T12 por el usuario, todo bien y commiteado (92e69dc, 2105b3a): "al hacer la sincronizacion en la otra pagina y intentar guardar los cambios se ve reflejado que hubo cambios y me pide recargar la pagina. al recargar las reliquias del personaje se mantuvieron estables no cambio nada"; el título pasa de "Agregar personaje" a "Editar personaje"; "atrás" muestra la lista actualizada; el aviso al cerrar sesión en el panel de admin dice "sin publicar" (el del editor, "sin guardar", no se probó a mano); `/mis-personajes/0/editar` muestra "Personaje no encontrado". El aviso "todavía no tiene build recomendada" y el título salen del mismo valor (`editorHeading`, `editor-view.ts:103-110`), así que desaparecen juntos al guardar. Siguiente: T10b.
- L47 (2027-01-01): el usuario confirmó el punto 4 de L46 en el editor: "lo probe tambien me daba la advertencia de que no se iba a guardar el personaje si se cerraba sesion". Sugerencia anotada en el backlog como US-28, para después de la US-16: "al borrar personajes en "mis-personajes" estaria bueno colocarles  una animacion cuando se borran  los elementos de la lista con el estilo del juego, estaba pensadon que podriamos utilizar el vfx de ruptura o algo similar y reordenar la lista cuando este se borre, porque actualmente no lo hace".
- L48 (2027-01-01): el usuario commiteó L46-L47 y pidió empezar T10b: "si arranca ya comitee esos cambios". Va en su propio commit. Al agregar un personaje arranca con la build recomendada completa (cono y reliquias) y se edita lo distinto (L37). Regla para quien la haga: ningún `pnpm`/`npm`/`npx` dentro de copias temporales (L43).
- L49 (2027-01-01): T10b implementada por gentle-ai-worker (sin commit, sin probar en navegador): build recomendada con reliquias al agregar (S, después A, después B; 5 estrellas, +15, substats vacíos), panel de reliquia y de substat, copiar una pieza, catálogo de reliquias solo en la ruta de edición. Worker: lint y tsc en verde, web 812 tests, backend 1838. Preguntas abiertas para el usuario: (1) el cono recomendado solo toma prioridad S, los sets bajan a A o B; (2) sin stat principal recomendado la ranura queda vacía; (3) - y + de un substat cambian solos las mejoras y pueden pasarse del tope. Sin hacer, aunque está en la maqueta: mantener apretado - o + y Re Pág / Av Pág. Decide el orquestador: el test compartido pasa de `backend/test/fixtures/` a `backend/src/playerCharacters/`, y si el catálogo de reliquias no responde la edición muestra el error de servicio, como con el resto del catálogo.
- L50 (2027-01-01): respuestas del usuario a L49: (1) cono: "Con el mejor que haya: S, A o B", y el aviso dice qué prioridad tomó; (2) sin stat principal recomendado: "Dejarla vacía y avisar"; (3) substats: "Recorren todos, pero frenan en el tope": - y + recorren todos los valores, las mejoras cambian solas y + se deshabilita cuando el valor siguiente pasaría el máximo de mejoras de la pieza. El orquestador suma a T10b lo de la maqueta que faltaba: mantener apretado - o + para repetir, y Re Pág / Av Pág para saltar una mejora entera, con el mismo tope.
- L51 (2027-01-01): T10b verificada por gentle-ai-verify en Chromium real (1280 y 390 px táctil, datos reales del catálogo): S1, S3 y S4 cumplidas; un toque = un paso; editar solo el nivel deja las reliquias idénticas en el PUT; `validarBuild` acepta lo que se manda. Defectos corregidos por el orquestador con tests (RED: 1632 casos): (1) Re Pág / Av Pág podían mover el valor al revés; (2) encontrado al corregir: con el tope justo, + frenaba antes del mayor valor posible (Velocidad: 9,8 en vez de 10,4) y - podía sumar una mejora, porque los valores de una cantidad y la siguiente se intercalan; ahora se filtran por margen antes de moverse; (3) el foco se perdía tras "Quitar pieza" y "Restaurar recomendada". Sin probar: toque largo en un teléfono real y la barra de guardado junto a la navegación inferior en la ruta real.
- L52 (2027-01-01): segunda pasada de gentle-ai-verify sobre los arreglos de L51, en Chromium a 1280 y 390 px: sin defectos. El foco queda en la ranura vacía o en el set y no se roba al escribir ni al mantener apretado; Velocidad llega a 10,4 y frena con su motivo; Re Pág sube y Av Pág baja. La ruta real oculta la navegación inferior (`hasOwnActionBar`, con test), así que no se pisa con la barra de guardado. Después de L51: lint, tsc y web 2038 en verde; backend 1838. El foco y el teclado no tienen test automático. Falta la prueba manual, con toque largo en un teléfono real.
- L53 (2027-01-01): prueba manual de T10b por el usuario. Bien: build recomendada (Bronya), sin build (Bailu), copiar una pieza, editar solo el nivel. Textual: "Cuando recargo la pagina , lo elementos se mantienen pero el boton de guardar personaje no deberia de estar resaltado porque no existe ningun cambio."; "Al subirlo con los botones de - y +, lo estoy probando con la substat de atq y cuando estoy en la mejora nivel 3 de atq con 80 puntos si aumentoa 84 pasa a nivel 4 pero si avanzo un paso mas esta vuelve al nivel 3 de mejora sin cambiar el 84 puntos de atq, se comporta de la misma manera cuando querermos pasar del nivel 4 a 5 con 101-103-105  pt de ataque"; "Estoy desde el inspeccionar y al mantener apretado el boton de + y - este abre el menu del navegador"; "podrias hacer un boton que copie el set completo de reliquias de un personaje"; "Sincronice dsp de haber editado uno de enka y lo dejo como yo lo habia editado. lo mejor aca seria que enka sea la fuente de verdad".
- L54 (2027-01-01): causas leídas en el código: `SaveButton` solo se apaga con `saved`, no con `clean`; `stepSub` ordena por valor y mezcla cantidades de mejoras; `LevelField` no frena `contextmenu` (los substats sí: falta reproducir si ahí también pasa). El usuario eligió "Enka siempre pisa": cambia R31, R33 y R34, reemplaza la pantalla de conflictos y la regla de - y + de L50 ("recorren todos los valores").
- L55 (2027-01-01): T10c verificada por gentle-ai-verify: sin graves; PostgreSQL real 38/38, backend 1829. El test de PUT contra sincronización exigía la regla vieja (ganaba siempre lo manual): ahora gana entero el último que escribe, sin mezcla. Hallazgos a corregir: (1) si falla el catálogo al buscar los nombres después de guardar, responde 503 y el reemplazo no se avisa nunca; (2) textos que contradicen "Enka siempre pisa": `CharacterEditor.tsx` (lo corrige T13), `CharactersView.tsx:47`, `GameTab.tsx:264`. Aceptado: si Enka omitiera las reliquias o el cono de un personaje, no se distingue de "vacío" y pisaría la build (no comprobado contra Enka); un Trazacaminos igual salvo el género se reemplaza sin aviso.
- L56 (2027-01-01): corregido L55 (1) con test (RED 503, GREEN 200 con `nombre: null`) y el texto de `CharactersView.tsx`; el de `GameTab.tsx` era correcto. Backend 1830 en verde. Queda el texto de `CharacterEditor.tsx`, en T13.
- L57 (2027-01-01): T13 implementada: guardar apagado con "Sin cambios", - y + por cantidad de mejoras, `StepButton` compartido por nivel y substats, copiar el set con aviso previo y "Deshacer la copia". El menú al mantener apretado se reprodujo y corrigió en Chromium solo en los botones de nivel; en los substats no se pudo reproducir (ya estaba frenado), así que el freno en toda la página mientras se aprieta cubre hipótesis, no una causa vista. El orquestador saca el aviso de la copia al guardar. Lint, tsc, web 2073 y backend 1830 en verde. Sin probar en navegador: copiar el set y deshacer; sin probar en un teléfono real: el toque largo.
- L58 (2027-01-01): prueba manual del usuario sobre f9cd426, fbc0edf y 6b48983: bien guardar, mejoras, mantener apretado (nivel y substats) y Enka. Falla copiar el set: "Cuando hago click sobre el boton de copiar el set de otro personaje, este abre y cierra un modal y no logro interactuar con la interfaz." Causa leída: `CopySetDialog` se monta ya abierto (por su `key`), StrictMode repite el efecto de `ModalDialog` (abre, cierra, abre) y el evento `close` del cierre intermedio llega tarde y llama a `onClose`. Arreglo en `ModalDialog`: se ignora si el diálogo está abierto.
- L59 (2027-01-01): arreglo de L58 verificado por gentle-ai-verify en Chromium con el editor real en StrictMode: con el código anterior el diálogo se cierra solo (sin StrictMode no), con el nuevo queda abierto. Copiar, volver, deshacer, cerrar (Escape, afuera, botón) y foco bien; los otros diálogos, igual que antes; sin desbordes a 390 y 1280 px con 40 personajes. Sin test automático: hace falta un navegador.
- L60 (2027-01-01): prueba manual de L58 por el usuario: "todo correcto. podemos pasar a la t11". Arreglo commiteado (6f91638). T11 en curso sobre 313b9f5..6f91638. Chequeos del CI en local, todos en verde: backend 1830, web 2073, Redis 37, PostgreSQL 38 (migraciones sin correr: la rama no las cambia).
- L61 (2027-01-01): juez A (tercera ronda, 313b9f5..6f91638): APROBADO, sin graves. JD-A3-001 WARNING: el aviso de la sincronización muestra `{NICKNAME}` si Enka reemplaza al Trazacaminos (`game-account.adapter.ts:58`, `toReplaced` no traduce el nombre). JD-A3-002 WARNING: empezar a deslizar la pantalla sobre un - o + cambia el valor, porque el paso se aplica al apoyar el dedo; en nivel puede recortar trazas (`StepButton.tsx:60`, `hold-repeat.ts:42`). JD-A3-003 WARNING: el foco se pierde al pasar de la lista a la confirmación de copiar el set y al volver (`RelicSetCopy.tsx:111,125`). JD-A3-004 SUGGESTION: copiar un set mientras se guarda pierde el aviso y "Deshacer" (`CharacterEditor.tsx:281`). JD-A3-005 SUGGESTION: si se pierde la respuesta de un guardado que sí se hizo, el reintento dice que cambió en otra pestaña y que no se guardó (`save.errors.ts:135`). JD-A3-006 SUGGESTION: la nota "Copiaste la pieza de A" queda vieja tras copiar o deshacer un set (`RelicEditor.tsx:419`).
- L62 (2027-01-01): juez B (tercera ronda, mismo rango): CAMBIOS PEDIDOS. JD-B3-001 CRITICAL = JD-A3-002, reproducido en Chromium con una página de prueba (un deslizamiento sobre el botón aplica un paso; no en el editor real). JD-B3-002 WARNING = JD-A3-001. JD-B3-003 WARNING = JD-A3-005, agrega que rompe la regla de Diseño T9 de que repetir el pedido da el mismo resultado. JD-B3-004 SUGGESTION = JD-A3-003. Sospecha sin probar: con TalkBack o VoiceOver, - y + podrían dar dos pasos o ninguno. Se corrigen todos en T14.
- L63 (2027-01-01): T14 implementada y verificada por gentle-ai-verify con el editor real en Chromium (100 escenarios a 390 y 1280 px): con el código anterior deslizar sobre - o + cambiaba el valor, ahora no; toques, mantener, mouse, teclado y clic virtual dan los pasos justos. PUT repetido, variantes y carreras bien en PostgreSQL real. Aceptado: apoyar más de 400 ms y después deslizar cuenta como mantener apretado. Sin probar: teléfono real, TalkBack y VoiceOver. El verificador ejecutó por error un `select 1` contra el contenedor `astral_meta`; falló por el usuario y no leyó ni escribió nada. El orquestador agregó `via` a `ReplacedApi` y un test PG de dos PUT iguales a la vez.

# US-16 Personajes del jugador — seguimiento ODD

Rama `feat/us-16-uid-enka` desde `desarrollo`. La especificación completa (R1-R42) es `docs/specs/us-16-uid-enka.md`:
leela entera antes de cualquier tarea. El usuario hace todos los commits.

## Specs

- S1: Especificación aprobada: `docs/specs/us-16-uid-enka.md`, requisitos R1-R42.
- S2: Trazacaminos: "ambos trailbraizer son iguales lo unico que cambia es su imagen y la tenemos, podemos detectar si es el masculino o femenino y simplemente mostrar su imagen."
- S3: Carga manual: "ami me gustaria que se puedieran agregar, editar, eliminar nuevos personajes mostrados".
- S4: Editor: "crear una manera dinamica de agregar los personajes y que no sea tedioso, escribiendo en formularios, que sea sencillo pero que ofrezca un menu similar al juego para que el usuario se sienta comodo al momento de personalizar o agregar un personaje nuevo".

## Tasks

| ID | Tarea | Specs | Ruta | Estado | Evidencia |
|---|---|---|---|---|---|
| T1 | Demora y formato de la firma; respuesta de ejemplo sin datos personales | S1 | inline | hecha | `backend/test/fixtures/enka-showcase.json`; L3 |
| T2 | Catálogo `relic_sub_affixes` en la sincronización de reliquias | S1 | gentle-ai-worker | hecha | L4; sin commit |
| T3 | Migración, entidades y cliente de Enka con validación | S1, S2 | gentle-ai-worker | hecha | L4; migración 1798610900000; sin commit |
| T4 | Vincular, verificar y desvincular | S1 | gentle-ai-worker | hecha | L5; sin commit |
| T5 | Sincronizar, conflictos y quitar personajes | S1, S2 | gentle-ai-worker | hecha | L5; sin commit |
| T6 | Diseño en el canvas: "Mis personajes", pestaña "Juego" y editor | S1, S3, S4 | gentle-ai-worker | en curso | — |
| T7 | Web: vincular, sincronizar y ver personajes | S1 | — | pendiente | — |
| T8 | Primer PR: revisión de seguridad independiente y prueba manual | S1 | — | pendiente | — |
| T9 | API de carga manual con sus reglas de validación | S1, S3 | — | pendiente | — |
| T10 | Web: editor visual y resolver conflictos | S1, S3, S4 | — | pendiente | — |
| T11 | Segundo PR: revisión y prueba manual | S1 | — | pendiente | — |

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
- `POST /game-account/verify` → `{ cuenta, mostrados, guardados, conflictos }`. 409 `sin_codigo`, `codigo_no_visible`
  (+ `Retry-After`), `cuenta_ya_vinculada`; 404 `uid_no_encontrado`; 503 `enka_no_disponible` (`Retry-After` si se sabe); 429.
- `POST /game-account/sync` → `{ mostrados, guardados, conflictos, sincronizadoEn|null, proximaEn|null }`. 409
  `cuenta_no_vinculada`, `cuenta_cambio`; 404, 503 y 429 como `verify`.
- `POST /game-account/conflicts/:characterId` → `{ personaje: PersonajeVista }`; 409 `conflicto_vencido`.
- `DELETE /game-account` → 204, también sin vínculo. `GET /player-characters` → `{ personajes: PersonajeVista[] }`.
  `DELETE /player-characters/:characterId` → 204 o 404.
- `Conflicto = { characterId, manual: PersonajeVista, enka: PersonajeVista }`.
- `PersonajeVista = { characterId, varianteId, origen, creadoEn, actualizadoEn, sinDatos, nombre, rareza, via, elemento,
  imagen: { icono, vista, retrato }|null, nivel, ascension, eidolon, mejoradoId, trazas: [{ pointId, nivel }],
  conoDeLuz: { id, sinDatos, nombre, rareza, via, imagen|null, nivel, ascension, superposicion }|null,
  reliquias: [{ ranura, id, sinDatos, nombre, rareza, icono, nivel, set: { id, nombre, icono, esPlanar }|null,
  principal: Stat, substats: [Stat & { cantidad, mejoras }] }] }`;
  `Stat = { afijoId, sinDatos, propiedad, nombre, valor|null, esPorcentaje|null }` (valor crudo: 0.0616 es 6,16 %).

## Log

- L1 (2026-12-29): pedido original: "ya esta todo en desarrollo vamos con la especificacion". Decisiones de la entrevista en "Decisiones del usuario" de la especificación.
- L2: el usuario aprobó: "ya escribi en la bio el codigo y podes comenzar con las especificaciones". Dio su UID y permiso para consultarlo: no se guarda en el repositorio.
- L3 (2026-12-29): firma `AM-7K4P2X` puesta por el usuario: ausente a los 68 s de empezar a consultar y visible a los 135 s, idéntica a lo escrito. T1 cerrada.
- L4 (2026-12-29): T2 y T3 hechas y verificadas por el orquestador: 1507 tests de backend, tsc 0, lint OK, `migration:check` OK; las 4 tablas ya están en la base de desarrollo. Sin comprobar contra Enka real: cómo responde un perfil oculto. Los personajes vacíos se tratan igual que `mostrados: false`.
- L5 (2026-12-29): T4 y T5 hechas (gentle-ai-worker) y verificadas por el orquestador: 1632 tests de backend (13 de PostgreSQL real se saltean sin `PG_TEST_URL`; el worker los corrió contra una base descartable, ya borrada), tsc 0, lint OK. Códigos de error agregados: `cuenta_ya_vinculada`, `cuenta_no_vinculada`, `cuenta_cambio`.

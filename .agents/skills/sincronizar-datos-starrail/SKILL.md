---
name: sincronizar-datos-starrail
description: Cómo traer y actualizar los datos de Honkai Star Rail en la base de AstralMeta desde StarRailRes (Mar-7th) y Dimbreath (con caché en disco y reintentos) mediante endpoints POST /<recurso>/sync y el script scripts/sync-all.sh. Usala cuando haya que importar personajes, conos de luz, reliquias, ítems, habilidades o un recurso nuevo del juego, cuando la base esté vacía, o cuando un sync falle.
---

# Sincronización de datos del juego

## Fuente

Todos los datos salen de `https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/<archivo>.json`
(en español). Ejemplos: `characters.json`, `light_cones.json`, `light_cone_ranks.json`,
`light_cone_promotions.json`. Las imágenes son rutas relativas (`image/...png`) que el frontend completa
con `https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/`. Los tipos de esas respuestas están en
`backend/src/interfaces/api_interfaces/star-rail-api.interfaces.ts`: extendelos ahí, no uses `any` nuevo.

## Patrón del método `sync` (ver `lightCone.service.ts`)

1. Descargá todos los JSON necesarios en paralelo con `Promise.all` y un `fetchJson` que lance error si
   `!res.ok`.
2. Recorré el archivo base y combiná por id los archivos secundarios (`ranks[id] ?? {}`).
3. Normalizá: ids a `int`, rareza a `Number`, strings vacíos en vez de `undefined` para columnas no nulas.
4. Guardá con `repository.upsert(lista, ['id'])`: es idempotente, se puede correr varias veces.
   Para entidades con hijos en cascada (personajes → promociones → materiales) usá `save` con relaciones.
5. Logueá la cantidad con `Logger` y devolvé `{ message: 'Sincronización Exitosa', count }`.
6. En el `catch`, logueá el error y lanzá `HttpException(..., 500)` con mensaje en español.

## Orden

`promotion_materials`, `exp_materials` y las tablas de dominios/enemigos tienen FK a `items`, por eso el orden es:
**items → progression → characters → light-cones → relics → domains → team-stats** (`team-stats` tiene FK a `characters`; va último para que una falla de su fuente no frene a los demás). Con el backend levantado:

```bash
./scripts/sync-all.sh            # usa http://localhost:3000
./scripts/sync-all.sh http://otra-url:3000
```

El script espera al backend, corta en el primer fallo y muestra la respuesta. Si agregás un recurso,
sumalo a `ENDPOINTS` en el lugar que exijan sus FKs.

Opciones del script:

```bash
./scripts/sync-all.sh --desde progression   # retoma desde ese paso (inclusive); valida el nombre contra ENDPOINTS
pnpm sync --desde progression               # lo mismo vía pnpm
./scripts/sync-all.sh --dry-run             # muestra URL y pasos que correría, sin llamar al backend ni pedir la API key
./scripts/sync-all.sh --help                # ayuda
```

## Descargas de Dimbreath (caché y reintentos)

- Todo lo que se baja de Dimbreath pasa por `DimbreathService` (`fetchText`, `fetchJson`, `fetchExcel`). Nunca lanzan: ante un
  fallo loguean un warn y devuelven `null`. Por debajo usan `DimbreathDownloader` (`backend/src/dimbreath/dimbreath-cache.ts`).
- Caché en disco en `backend/.cache/dimbreath/` (se cambia con `DIMBREATH_CACHE_DIR`; está ignorada por git). Vigencia:
  `DIMBREATH_CACHE_TTL_MINUTES` (60 por defecto, `0` la desactiva).
- La escritura es atómica (archivo temporal + rename) y las respuestas no-OK no se guardan. Los pedidos simultáneos del mismo archivo
  se deduplican.
- Reintentos (3) ante 429, 5xx o error de red: respeta `Retry-After`; si no viene, backoff exponencial con jitter. Cada espera
  tiene un tope de 60 s. Si igual falla y hay una copia vencida en disco, se usa con un warn.
- En un `sync-all` cada archivo se baja una sola vez, incluido `TextMapES.json` (~65 MB), que piden characters y domains.
- Para forzar datos nuevos tras un parche: borrá `backend/.cache/dimbreath` o corré el backend con `DIMBREATH_CACHE_TTL_MINUTES=0`.
- Regla: en servicios nuevos no hagas `fetch` directo a GitLab; usá `DimbreathService`.
- En los logs: `Dimbreath <archivo> desde caché (hace N min)` y `reintento i/3 en N s`.

## Progresión (EXP por nivel y libros de EXP)

- Fuente: Dimbreath (no StarRailRes), vía `DimbreathService.fetchExcel`: `ExpType.json` (costo de EXP de pasar de `Level`
  al siguiente; el nivel 100 no trae `Exp`; los personajes usan `TypeID` 1) y `AvatarExpItemConfig.json` (EXP de cada libro).
- Tablas: `exp_levels` (PK `type_id` + `level`, `exp` nullable) y `exp_materials` (PK `item_id` con FK a `items`, `exp`,
  `type_id`; 1 = libros de personaje). Código en `backend/src/progression/`; parsers puros en `utils/exp-parsers.ts`.
- Endpoints: `POST /progression/sync` (`@AdminOrApiKey`, invalida el tag `progression`) y `GET /progression/exp?type=1` público,
  que devuelve `{ levels: [{ level, exp }], materials: [{ item_id, exp, name, rarity, icon }] }` (404 si no hay datos del tipo).
- Si Dimbreath no responde, el sync devuelve 502 sin tocar la base. Los libros cuyo ítem no exista en `items` se omiten con un warn.
- El costo en créditos de subir de nivel no está en estos Excel, así que no se expone.

## Fuentes de obtención (dominios y enemigos)

- Fuente: Dimbreath, `MappingInfo.json` (dominios `FARM_ENTRANCE` con `FarmType` COCOON, COCOON2, ELEMENT o RELIC, una fila por nivel de
  equilibrio), `MonsterConfig.json` (MonsterID -> plantilla y nombre), `MonsterDrop.json` (ítems por plantilla) y `TextMapES.json`
  para los textos. Los nombres se resuelven con una sola pasada por el TextMap.
- Tablas: `domains` (`type`: CALYX_GOLDEN, CALYX_CRIMSON, ECHO_OF_WAR, STAGNANT_SHADOW, CAVERN o SIMULATED_UNIVERSE; RELIC -> CAVERN; columna `icon` nullable, hoy solo los mundos), `domain_items` (rango `min_world_level` /
  `max_world_level`, null = sigue hasta el último nivel con datos), `enemies` (id = MonsterTemplateID), `enemy_items` y
  `domain_enemies`. Además `items.subType` guarda el subtipo del ítem (constante `PROGRESSION_SUBTYPES` en `backend/src/items/`).
- Endpoints: `POST /domains/sync` (`@AdminOrApiKey`), `GET /domains` (paginado, filtro `type`), `GET /domains/:id` y `GET /items/:id`
  (con sus dominios y enemigos). Código en `backend/src/domains/`; parsers puros en `utils/domain-parsers.ts`.
- Las cavernas de la corrosión (ids 1201-1217) solo listan sets de reliquias, créditos y EXP trazacaminos; no se inventan relaciones con
  los materiales de EXP de reliquias (RelicExp).
- Descripciones: `ItemConfig.json` (`ItemDesc`) se descarga en el mismo sync de dominios (ya baja el TextMap, así no se descarga dos veces)
  y llena `items.description` solo de los subtipos de progresión. Es opcional: si falla, queda un warn y se conservan las descripciones
  guardadas (no devuelve 502). El sync de items no pisa `description`. El texto se guarda con las etiquetas del juego; la web las limpia.
- `GET /items/materials` (público, paginado): catálogo de `PROGRESSION_SUBTYPES` con filtros `subType` (varios separados por coma; 400 si
  no es válido), `rarity` y `name`; orden subType, rarity, id. La web carga todo con `limit=300` y cuenta en memoria.
- Dificultades y datos de enemigos (también Dimbreath):
  - `domain_stages` (PK `domain_id` + `difficulty`; `world_level`, `enemy_level`, `stamina_cost`) sale de `CocoonConfig.json` y
    `FarmElementConfig.json` (stages y costo por `MappingInfoID` + `WorldLevel`) y `StageConfig.json` (nivel del enemigo). Solo se
    guardan los WL que tienen ítems en `MappingInfo`; `difficulty` es la posición (1..N) por nivel de Equilibrio; en los cálices
    el costo de energía es por oleada. Código en `utils/domain-stages.ts`.
  - `enemies.rank` sale de `MonsterTemplateConfig.json` (Minion y MinionLv2 -> NORMAL, Elite -> ELITE, LittleBoss -> BOSS,
    BigBoss -> BIG_BOSS; otro valor -> null). `weaknesses` (StanceWeakList), `resistances` (DamageTypeResistance) y `description`
    (MonsterIntroduction del TextMap) salen de la fila canónica de `MonsterConfig.json` de cada plantilla.
- Wiki de Fandom como complemento OPCIONAL: fuente de las ubicaciones y respaldo de imagen de enemigos (`backend/src/fandomWiki/`, API MediaWiki
  `https://honkai-star-rail.fandom.com/api.php`, sin auth, User-Agent fijo `AstralMeta-sync/1.0`, pausa de ~300 ms entre lotes de 50):
  - Trae las ubicaciones de dominio (`Domain Infobox`: `world`, `area`; Category:Domains) y la imagen de enemigo (`Enemy Infobox`:
    `image`; Category:Enemies, resuelta con `imageinfo` y achicada a 256 px con `scaledImageUrl`). Esa imagen es solo el RESPALDO (ver
    "Imágenes de enemigos"): no se prueba contra el CDN ni se sube a Cloudinary, porque devuelve un challenge de Cloudflare a clientes
    que no son navegador (y en la web tampoco se ve bien por CORP); se guarda la URL tal cual.
  - Emparejamiento por nombre en inglés normalizado (`normalizeName`), con `TextMap/TextMapEN.json` de Dimbreath (se descarga solo en
    `enrichFromWiki`, después de soltar el TextMapES). Para dominios se usa el nombre corto (`domainShortName`); no hay emparejamiento
    difuso.
  - Traducción al español de mundos y zonas con `WorldDataConfig.json` (`WorldName`) y `MazePlane.json` (`PlaneName`), descargados como
    opcionales en el sync. Lo que no se traduce (o es ambiguo) queda en inglés.
  - Tabla `domain_locations` (PK `domain_id` + `world` + `area`, FK a `domains` con cascade): se reemplaza entera en cada sync
    exitoso de la wiki. Parsers puros en `utils/wiki-parsers.ts`.
  - Se puede apuntar a otra URL con la variable de entorno `FANDOM_API_URL` (sirve para probar el fallo). Si la wiki o el TextMapEN
    fallan, el sync NO falla: loguea `No se pudo completar con la wiki de Fandom: ...`, no toca `domain_locations`, conserva los iconos
    guardados y responde `wiki: 'sin datos'` y `domainLocations: null`. La respuesta del sync suma `domainLocations`, `enemyIcons`
    (objeto, ver "Imágenes de enemigos") y `wiki`.
- Qué queda null o sin completar: enemigos sin sprite en GitHub ni imagen en la wiki -> `icon` null (la web dibuja la inicial); lugares sin traducción -> en inglés;
  `domains.location` está deprecada y siempre es null (usar `locations`); Dimbreath tiene varios IDs de cáliz con el mismo nombre
  (p. ej. 1001, 1011, 1014, 1025 y 1028 = Bud of Memories) y no hay forma fiable de saber qué ID es qué ubicación, así que cada ID
  recibe todas las ubicaciones de su nombre.
- Forma de la API: `GET /domains/:id` devuelve `{ id, name, type, description, icon, location (siempre null), locations: [{ world, area }],
  stages: [...], items: [...], enemies: [...] }`; `GET /domains` suma `locations` (e `icon`) a cada dominio; `GET /items/:id` suma `icon`,
  `locations` y `enemies` (misma forma que los enemigos del ítem, ordenados por nombre) a cada entrada de `domains`. Las ubicaciones van ordenadas por mundo y zona. Los enemigos traen `icon`, `rank`, `weaknesses`, `resistances`
  y `description`.
- Archivos que baja el sync de dominios: `MappingInfo`, `MonsterConfig`, `MonsterDrop`, `MonsterTemplateConfig`, `CocoonConfig`,
  `FarmElementConfig`, `StageConfig` y `RogueAreaConfig` (obligatorios), `ItemConfig`, `WorldDataConfig` y `MazePlane` (opcionales) y el TextMap.
  Respuesta del sync: `{ message, domains, domainItems, domainStages, enemies, enemyItems, domainEnemies, descriptions, domainLocations,
  enemyIcons, simulatedUniverse: { worlds, enemies, items, itemsPorMundo, itemsPorEnemigos, icons }, wiki }`.
- Si Dimbreath falla el sync devuelve 502 sin tocar la base (incluye `RogueAreaConfig.json`: así no se borran los mundos guardados); si `items` está vacía devuelve 409 (corré primero el sync de items).
  Se guardan solo los enemigos que sueltan algún material de progresión o que aparecen en un dominio.

### Universo Simulado

Código en `backend/src/domains/utils/simulated-universe.ts`; corre dentro de `POST /domains/sync`.

- Fuente: `RogueAreaConfig.json` (Dimbreath). Mundos = filas con `AreaProgress` 1..9 (se aceptan 1..99); por mundo se usa la fila de menor
  `Difficulty`. El id del dominio es el `RogueAreaID` (110..190). `DisplayMonsterMap` = jefes y `DisplayMonsterMap2` = enemigos destacados
  (ids de monstruo). Esos enemigos se crean en `enemies` y se enlazan en `domain_enemies` igual que los de los dominios de farmeo.
- Cada mundo es un dominio de `type` SIMULATED_UNIVERSE con nombre `Universo Simulado: Mundo N` (el TextMap solo trae "Mundo N"; si el juego
  diera otro nombre se agrega ` — <nombre>`). Sin `domain_stages` ni `domain_locations`. Si el id de un mundo choca con el de un dominio de
  farmeo se descarta con un warn.
- `domain_items` (`min_world_level` 0, `max_world_level` null) sale de `items.comeFrom`: el texto "... Mundo N del Universo Simulado" enlaza
  con ese mundo; "De enemigos en el Universo Simulado" enlaza solo con los mundos donde algún jefe o destacado suelta el ítem en
  `MonsterDrop`; "Recompensa de puntos..." y el resto no se enlazan. No se inventan enlaces.
- Imagen (`domains.icon`): wiki de Fandom, categoría "Simulated Universe World" (`Domain Infobox`, campo `image`, emparejado por "World N").
  Cloudinary: carpeta `astralmeta/simulated-universe`, public_id `world-N` (una llamada `listFolder` por sync; las subidas manuales
  `world-N.png` en esa carpeta ganan). El CDN de la wiki responde 403 a los servidores, así que en la práctica se usa la URL escalada de la
  wiki salvo que se suban a mano. Nunca rompe el sync: si la wiki falla se conservan los iconos guardados (warn
  `No se pudieron leer las imágenes de los mundos del Universo Simulado en la wiki`).

### Imágenes de enemigos (GitHub + Cloudinary)

Código en `backend/src/enemyImages/` (`enemy-sprites.ts`, `cloudinary-store.ts`, `enemy-images.service.ts`); corre dentro de `POST /domains/sync`.

- Fuente principal: repo `mixuanda/MHYwiki` (Git LFS). Se baja de
  `https://media.githubusercontent.com/media/mixuanda/MHYwiki/master/site/images/monsterfigure/<archivo>` (figura) y
  `.../mostericon/<archivo>` (icono). No uses `raw.githubusercontent.com`: devuelve el puntero LFS, no la imagen.
- Emparejamiento: por el nombre de archivo de `ImagePath` (figura) y, si no está en el repo, `IconPath` (icono) de
  `MonsterTemplateConfig.json` de Dimbreath. `Monster_Unknown.png` significa sin imagen.
- Orden de elección de `enemies.icon`: 1) imagen manual de `astralmeta/enemies/manual`, 2) Cloudinary (figura, luego icono),
  3) respaldo de la wiki de Fandom, 4) `null`.
- Cloudinary con el SDK oficial, `public_id` `astralmeta/enemies/Monster_1002011` (figuras) y `astralmeta/enemies/icon/Monster_1002011`
  (iconos), `overwrite: false`; el original se achica a 512 px (`crop: limit`). En la base se guarda la URL de entrega
  `f_auto,q_auto,w_256,c_limit`.
- Dynamic folders: la cuenta los usa, así que el `public_id` NO crea carpeta en la Media Library (las imágenes quedaban sueltas en la
  raíz). Por eso cada subida lleva `asset_folder` = directorio del `public_id` (`assetFolderOf` en `cloudinary-store.ts`:
  `astralmeta/enemies` para figuras y `astralmeta/enemies/icon` para iconos). Las imágenes subidas antes del cambio se mueven a mano
  desde la UI de Cloudinary; el código no las mueve.
- Imágenes manuales: carpeta `astralmeta/enemies/manual` (`ENEMY_MANUAL_FOLDER`). El nombre del archivo es el id del enemigo
  (`5022020.png`); Cloudinary puede agregar un sufijo aleatorio (`5022020_abc123`) y se tolera (`manualEnemyId` toma los dígitos
  iniciales). Se leen con UNA llamada paginada de la Admin API por sync (`resources_by_asset_folder`, `listManual`) y ganan sobre el
  sprite de GitHub y la wiki: no se descarga ni sube nada para ese enemigo. Si el listado falla (credenciales, red) loguea un warn
  (`No se pudieron leer las imágenes manuales de Cloudinary ...`) y el sync sigue sin ellas, sin cortar las subidas ni marcar `error`.
- Idempotente: se lista lo ya subido con la Admin API una sola vez por sync (el plan gratuito limita a 500 llamadas/h, por eso no se
  consulta por archivo) y no se resube; si `enemies.icon` ya es una URL de Cloudinary no se hace nada. Concurrencia 4; las descargas
  reintentan 2 veces ante 429, 5xx o error de red.
- Cloudinary es OPCIONAL: credenciales en `CLOUDINARY_URL` (`cloudinary://API_KEY:API_SECRET@CLOUD_NAME`, el SDK la lee sola). Sin ella
  el sync no falla, loguea un warn una vez, usa el respaldo y conserva una URL de Cloudinary ya guardada. Si Cloudinary falla (red o
  credenciales): warn, se conservan los iconos guardados, se cortan las llamadas pendientes y el sync de Dimbreath termina igual.
- Cobertura medida: el repo tiene sprite para 351 de 427 enemigos (~82 %). Faltan 37 archivos, casi todos de Planarcadia (ids 50xxxxx),
  porque el repo se actualizó por última vez en feb. 2026; esos caen al respaldo de la wiki o a `null`.
- La respuesta del sync trae `enemyIcons: { cloudinary, manual, wiki, sinImagen, subidas, estado }`: enemigos con imagen de Cloudinary
  (incluye las manuales), cuántos de ellos salieron de la carpeta manual, con la de la wiki, sin imagen, archivos subidos en este sync, y `estado` = `'ok'` | `'sin configurar'` | `'error'`.
- El mismo store de Cloudinary también sirve a los mundos del Universo Simulado (ver esa sección): `EnemyImagesService.resolveWorldImages`.
- Regla: no esquives Cloudflare (nada de imitar un navegador, cambiar el User-Agent para pasar el challenge ni usar proxies). Si una
  fuente bloquea al servidor, se usa otra o queda `null`.
- Costo: el uso y los créditos de Cloudinary se ven en su dashboard, sección Usage/Billing.

## Equipos y sinergias (US-14)

- Fuente (no es StarRailRes ni Dimbreath): dataset [MocDataProcessed](https://huggingface.co/datasets/LvlUrArti/MocDataProcessed) de LvlUrArti (licencia MIT, pide
  que se lo cite) en Hugging Face, más dos archivos de GitHub (`LvlUrArti/MocStats`, carpeta `data/`). Se baja con `fetch` directo (aquí no pasa por
  `DimbreathService`), con 30 s de tiempo máximo por archivo y tope de 25 MB.
  - Carpetas: `GET https://huggingface.co/api/datasets/LvlUrArti/MocDataProcessed/tree/main`. Se toma la versión más nueva (comparación numérica
    por partes: `4.10.1` > `4.7.1`) que tenga `moc/comps/top_combined.json`; se prueban hasta 8 carpetas, de la más nueva a la más vieja.
  - De esa carpeta: `moc/comps/top_combined.json` (equipos), `moc/chars/duo_usages.json` (compañeros), `moc/chars/demographic.json` (jugadores: `total`
    de la entrada `"12"`) y `builds.json` (velocidad y energía; solo la fila total, `special_role` vacío o `ALL`).
  - De MocStats: `characters.json` (slug -> ID del juego; los Trazacaminos usan los IDs impares 8001..8009, y con un slug repetido gana el ID más bajo)
    y `versions/config.json` (fecha de recolección `dd/mm/aaaa` y fase de la MoC, que puede ser `null`).
- Grupos: los nombres de la fuente engañan. Clasifican cada equipo con sus eidolones y los de OTRO equipo que el jugador usó en el mismo piso
  (`check_whale` + `get_side_comp`; de los tres lados de la MoC solo cuenta dos): sin sufijo = `E0` (ningún 5★ limitado tiene eidolones), `_c1`/`_e1` =
  `E1_E2` (alguno tiene E1 o E2 y ninguno más), `_c6`/`_e6` = `E3_E6` (alguno tiene E3 o más).
- `energy_regen` es lo que se suma a la base de 100 % (24.4 = 124,4 % en total).
- Reglas: 99,99 rondas = sin dato (`null`); solo se guardan equipos (uso × jugadores) y compañeros (`app_flat`) con al menos 10 usos en su grupo, y
  promedios con velocidad > 0 y al menos 10 jugadores; el relleno `-` de `duo_usages` se salta. Un equipo repetido con los mismos 4 personajes en otro
  orden se guarda una vez (gana más uso, luego menos rondas, luego el primero de la fuente). Si un personaje no existe en la base (o no tiene ID en la
  fuente) se omite todo el equipo o compañero y queda un warn con los slugs.
- Tablas (migración `AddTeamStats`, todas con FK a `characters` `ON DELETE CASCADE`): `team_stat_snapshots` (una sola fila, `id` 1: versión, fase,
  fecha de recolección, jugadores), `team_usages` (grupo `eidolon_group`, los 4 personajes en el orden de la fuente, `usage` en %, `avg_rounds`),
  `character_partners` (PK personaje + compañero + grupo: `rate`, `avg_rounds`, `uses`) y `character_play_stats` (`speed`, `energy_regen` en %).
  Código en `backend/src/teamStats/`; lectores puros con tests en `utils/team-stats-parsers.ts` (recortes reales en `utils/fixtures/`).
- Endpoints: `POST /team-stats/sync` (`@AdminOrApiKey`, invalida el tag `team-stats`) y `GET /characters/:id/teams` público: por grupo (`E0`, `E1_E2`,
  `E3_E6`, siempre los tres) hasta 5 equipos (por uso y, a igual uso, menos rondas) y 8 compañeros (por `rate`), con `snapshot` y `play_stats`
  (`null` si no hay). Sin datos del personaje: 200 con listas vacías; personaje inexistente: 404.
- Si falla: cualquier descarga, tiempo agotado, tamaño excesivo o forma distinta (`SourceShapeError`) responde 502 con el nombre del archivo, y también
  si después de filtrar quedan 0 equipos o 0 compañeros. Todo se descarga y valida ANTES de la transacción, así que los datos guardados quedan
  intactos. El reemplazo de las cuatro tablas es una sola transacción que empieza con `pg_advisory_xact_lock`: dos sync simultáneos no se mezclan,
  el segundo espera al primero y recién entonces borra y reinserta. La fuente publica con atraso (la fase puede haber terminado); la web lo avisa.

## Sets de reliquias

- Fuente: `relic_sets.json` de StarRailRes (mismo repo y carpeta `es`). Tabla `relic_sets` (id del juego, `name`, `desc_two`, `desc_four`,
  `properties_two`, `properties_four` en jsonb, `icon` relativo, `is_planar`). Un set con una sola descripción es un ornamento planetario
  (`desc_four` y `properties_four` null); en las cavernas con bonus de 4 piezas condicional `properties_four` es `[]` y solo hay texto.
- Se sincroniza dentro de `POST /relics/sync` y es OPCIONAL: si la descarga falla, el sync loguea `No se pudieron sincronizar los sets de
  reliquias: ... Se conservan los guardados`, las piezas se guardan igual y la respuesta trae `sets: null` (si no, `sets` = cantidad guardada).
  Parser puro en `backend/src/relics/utils/relic-sets.ts`.
- Estadísticas principales (US-05): también dentro de `POST /relics/sync`, desde `relic_main_affixes.json` (grupos de afijos por pieza, con
  `base` y `step`) y `properties.json` (nombre en español y si es porcentual), ambos de StarRailRes. Tabla `relic_main_affixes` (PK `group_id` +
  `affix_id`; `property`, `name`, `is_percent`, `base`, `step`): el valor a nivel L es `base + step × L`. Se guarda con `upsert` por
  `['group_id','affix_id']`. Es OPCIONAL: si cualquiera de las dos descargas falla o no queda ninguna fila válida, loguea `No se pudieron
  sincronizar las estadísticas principales: ... Se conservan las guardadas`, no borra nada y la respuesta trae `main_affixes: null` (si no, la
  cantidad guardada). Parser puro en `backend/src/relics/utils/relic-main-affixes.ts`.
- Substats (US-16): también dentro de `POST /relics/sync`, desde `relic_sub_affixes.json` (grupo = `relics.sub_affix_id`; cada afijo trae `base`, `step`
  y `step_num`) y `properties.json`. Tabla `relic_sub_affixes` (PK `group_id` + `affix_id`; `property`, `name`, `is_percent`, `base`, `step`,
  `step_num`). A diferencia de `relic_main_affixes`, `property` se guarda SIN el sufijo `Base` (`CriticalChanceBase` -> `CriticalChance`), que es
  como la nombra Enka; el nombre sale de `properties.json` con la propiedad original. El valor de un substat es `base × cantidad + step × mejoras`
  (cada mejora suma de 0 a `step_num` pasos; `relicSubAffixValue`). Es OPCIONAL, igual que las principales: si falla, loguea `No se pudieron
  sincronizar los substats de reliquias: ... Se conservan los guardados`, no borra nada y la respuesta trae `sub_affixes: null` (si no, la cantidad
  guardada). Parser puro en `backend/src/relics/utils/relic-sub-affixes.ts`; los tests lo comprueban contra la respuesta real de Enka
  (`backend/test/fixtures/enka-showcase.json`).
- Principal recomendada por personaje: tabla `character_main_stats` (PK `character_id` + `slot` BODY|FOOT|NECK|OBJECT, `property`). No sale del
  sync y no depende del set: en el juego la principal es de la pieza.
- GET públicos: `GET /relics/sets?page=&limit=&name=&planar=true|false` (paginado, orden por id) y `GET /relics/sets/:id` (404 si no existe).
- Recomendaciones curadas (US-05): tabla `character_builds` (conos, cavernas y planares por personaje, con prioridad S/A/B, posición y nota).
  No salen del sync: las carga un admin con `PUT /characters/:id/builds` (sesión de rol `admin`), que reemplaza todo; la lista vacía las borra.
  El cuerpo admite `patch` opcional (`"3.8"`, formato mayor.menor, máx. 10 caracteres), que se guarda en
  `character_builds.patch` (nullable, el mismo valor en todas las filas de la carga). Si no se envía, la build
  queda sin parche, porque el PUT reemplaza todo.
- `GET /characters/:id` trae `builds` con el impacto de los bonus fijos calculado (nivel 80, con el primer cono recomendado como base).
  `builds.patch` devuelve el parche de la build (`null` si no hay). El PUT invalida el tag `characters` de la web.
- Resumen curado (US-06): tabla `character_summaries` (una fila por personaje: `pros`, `cons`, `patch`, `updated_at`). No sale del sync ni
  lo toca: lo carga un admin con `PUT /characters/:id/summary` (sesión de rol `admin`), que reemplaza todo. Cuerpo:
  `{ "pros": [...], "cons": [...], "patch": "3.8" }`, con hasta 4 textos de 80 caracteres por lista, sin repetidos. Los tres campos son
  obligatorios siempre; `pros` y `cons` vacíos borran el resumen. Responde `{ "summary": {...} | null }` e invalida el tag `characters`.
- `GET /characters/:id` trae `summary` (`null` si no hay). El listado y `/search/index` no lo incluyen.

## Iconos y materiales de personajes

- Los iconos de `items` se guardan con URL completa (helper `toStarRailResUrl` en `backend/src/common/star-rail-res.ts`,
  idempotente: no duplica el prefijo si ya es URL). Tras actualizar el código, volvé a correr el sync de items.
- `GET /characters/:id` trae `materials_info` con los materiales de ascensión y de rastros del personaje.

## API key de administración

Los `POST /<recurso>/sync` exigen el header `x-api-key` con el valor de `ADMIN_API_KEY` (`.env` de la raíz;
generala con `openssl rand -hex 32`). `sync-all.sh` la toma del entorno o, si no está, del `.env` de la raíz
(sin hacer `source`) y corta antes de empezar si no la encuentra. Para un sync suelto:

```bash
curl -X POST -H "x-api-key: $ADMIN_API_KEY" http://localhost:3000/characters/sync
```

Los GET de datos siguen públicos. Los sync también aceptan una sesión de administrador (US-08). La clave solo
sirve para los sync: el contenido curado (`PUT /tiers/:mode`, `PUT /characters/:id/builds` y
`PUT /characters/:id/summary`) exige una sesión de rol `admin`.

## Caché de la web

- Al terminar un sync exitoso, el backend llama `POST <WEB_URL>/api/revalidate` (servicio `WebCacheService` en `backend/src/webCache/`, invocado desde los controladores) para que la web invalide al instante su caché de datos de Next (`revalidateTag` con `{ expire: 0 }`).
- Tags: characters → `characters`, `search-index`; team-stats → `team-stats`; light-cones → `light-cones`, `search-index`; progression → `progression`; items y domains → `materials`; relics → `characters` (los sets se ven en las builds del detalle de personaje; no entra en el índice de búsqueda). Los nombres están en `web/app/core/utils/cache-tags.ts`: si agregás un fetch cacheado nuevo, dale tag ahí y sumalo al sync que corresponda.
- Variables: `WEB_URL` (backend, por defecto `http://localhost:4000`) y `REVALIDATE_SECRET` (el mismo valor en el `.env` de la raíz y en `web/.env.local`).
- Es tolerante a fallos: si la web está apagada o falta el secreto, el sync responde OK y queda un warn en el log; la web se actualizará igual cuando venza el `revalidate` (1 h, o 5 min el índice de búsqueda).
- Ojo: el backend además cachea en memoria el índice de búsqueda 5 min (`INDEX_TTL_MS` en `globalSearch.service.ts`), así que el buscador puede tardar hasta 5 min en reflejar el sync.

## Si falla

- `401` en un sync → falta la key, no coincide con `ADMIN_API_KEY` del backend, o el backend no la tiene configurada
  (sin ella rechaza todo). Reinicialo después de editar el `.env`.
- Error de FK → se corrió fuera de orden; volvé a correr `sync-all.sh` completo.
- `function unaccent does not exist` al filtrar → `CREATE EXTENSION IF NOT EXISTS unaccent;` en la base.
- `502` de team-stats → el mensaje nombra el archivo (Hugging Face o GitHub caído, versión nueva con otro formato); no se tocó nada, reintentá más tarde.
  Si dice "parece incompleta", la recolección trajo menos de 150 equipos, 400 compañeros o 30 promedios (`MIN_IMPORT` en `team-stats.service.ts`) o algún grupo vacío.
  Si dice "más vieja que la guardada", la fuente retiró su última recolección: se conserva la que hay.
- `502` de progression o domains con `429` de GitLab en el log → esperá unos minutos y retomá con
  `./scripts/sync-all.sh --desde <paso>`; lo ya bajado se sirve desde la caché.
- Timeout → el script ya usa `--max-time 900`; revisá la red hacia raw.githubusercontent.com.
- La web sigue mostrando datos viejos tras el sync → revisá en el log del backend los warn `No se invalidó la caché de la web` o `No se pudo invalidar la caché de la web` (falta `REVALIDATE_SECRET`, la web no está en `WEB_URL` o los secretos no coinciden).
- Campos nuevos en el JSON (parches nuevos, vías nuevas como Elation/Memory): agregalos a la interfaz y
  al mapeo del frontend (`PATH_FROM_API` en `light-cone.adapter.ts`).

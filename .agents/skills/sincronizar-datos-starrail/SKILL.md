---
name: sincronizar-datos-starrail
description: Cómo traer y actualizar los datos de Honkai Star Rail en la base de AstralMeta desde el repositorio StarRailRes (Mar-7th) mediante endpoints POST /<recurso>/sync y el script scripts/sync-all.sh. Usala cuando haya que importar personajes, conos de luz, reliquias, ítems, habilidades o un recurso nuevo del juego, cuando la base esté vacía, o cuando un sync falle.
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

`promotion_materials` y `exp_materials` tienen FK a `items`, por eso el orden es:
**items → progression → characters → light-cones → relics**. Con el backend levantado:

```bash
./scripts/sync-all.sh            # usa http://localhost:3000
./scripts/sync-all.sh http://otra-url:3000
```

El script espera al backend, corta en el primer fallo y muestra la respuesta. Si agregás un recurso,
sumalo a `ENDPOINTS` en el lugar que exijan sus FKs.

## Progresión (EXP por nivel y libros de EXP)

- Fuente: Dimbreath (no StarRailRes), vía `DimbreathService.fetchExcel`: `ExpType.json` (costo de EXP de pasar de `Level`
  al siguiente; el nivel 100 no trae `Exp`; los personajes usan `TypeID` 1) y `AvatarExpItemConfig.json` (EXP de cada libro).
- Tablas: `exp_levels` (PK `type_id` + `level`, `exp` nullable) y `exp_materials` (PK `item_id` con FK a `items`, `exp`,
  `type_id`; 1 = libros de personaje). Código en `backend/src/progression/`; parsers puros en `utils/exp-parsers.ts`.
- Endpoints: `POST /progression/sync` (`@AdminOnly`, invalida el tag `progression`) y `GET /progression/exp?type=1` público,
  que devuelve `{ levels: [{ level, exp }], materials: [{ item_id, exp, name, rarity, icon }] }` (404 si no hay datos del tipo).
- Si Dimbreath no responde, el sync devuelve 502 sin tocar la base. Los libros cuyo ítem no exista en `items` se omiten con un warn.
- El costo en créditos de subir de nivel no está en estos Excel, así que no se expone.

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

Los GET siguen públicos. Es una protección provisoria hasta US-08 (JWT + bcrypt).

## Caché de la web

- Al terminar un sync exitoso, el backend llama `POST <WEB_URL>/api/revalidate` (servicio `WebCacheService` en `backend/src/webCache/`, invocado desde los controladores) para que la web invalide al instante su caché de datos de Next (`revalidateTag` con `{ expire: 0 }`).
- Tags: characters → `characters`, `search-index`; light-cones → `light-cones`, `search-index`; progression → `progression`; items y relics no invalidan nada (no salen en la web cacheada ni en el índice de búsqueda). Los nombres están en `web/app/core/utils/cache-tags.ts`: si agregás un fetch cacheado nuevo, dale tag ahí y sumalo al sync que corresponda.
- Variables: `WEB_URL` (backend, por defecto `http://localhost:4000`) y `REVALIDATE_SECRET` (el mismo valor en el `.env` de la raíz y en `web/.env.local`).
- Es tolerante a fallos: si la web está apagada o falta el secreto, el sync responde OK y queda un warn en el log; la web se actualizará igual cuando venza el `revalidate` (1 h, o 5 min el índice de búsqueda).
- Ojo: el backend además cachea en memoria el índice de búsqueda 5 min (`INDEX_TTL_MS` en `globalSearch.service.ts`), así que el buscador puede tardar hasta 5 min en reflejar el sync.

## Si falla

- `401` en un sync → falta la key, no coincide con `ADMIN_API_KEY` del backend, o el backend no la tiene configurada
  (sin ella rechaza todo). Reinicialo después de editar el `.env`.
- Error de FK → se corrió fuera de orden; volvé a correr `sync-all.sh` completo.
- `function unaccent does not exist` al filtrar → `CREATE EXTENSION IF NOT EXISTS unaccent;` en la base.
- Timeout → el script ya usa `--max-time 900`; revisá la red hacia raw.githubusercontent.com.
- La web sigue mostrando datos viejos tras el sync → revisá en el log del backend los warn `No se invalidó la caché de la web` o `No se pudo invalidar la caché de la web` (falta `REVALIDATE_SECRET`, la web no está en `WEB_URL` o los secretos no coinciden).
- Campos nuevos en el JSON (parches nuevos, vías nuevas como Elation/Memory): agregalos a la interfaz y
  al mapeo del frontend (`PATH_FROM_API` en `light-cone.adapter.ts`).

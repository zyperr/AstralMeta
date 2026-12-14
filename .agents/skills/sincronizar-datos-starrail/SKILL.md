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

`promotion_materials` tiene FK a `items`, por eso el orden es:
**items → characters → light-cones → relics**. Con el backend levantado:

```bash
./scripts/sync-all.sh            # usa http://localhost:3000
./scripts/sync-all.sh http://otra-url:3000
```

El script espera al backend, corta en el primer fallo y muestra la respuesta. Si agregás un recurso,
sumalo a `ENDPOINTS` en el lugar que exijan sus FKs.

## Si falla

- Error de FK → se corrió fuera de orden; volvé a correr `sync-all.sh` completo.
- `function unaccent does not exist` al filtrar → `CREATE EXTENSION IF NOT EXISTS unaccent;` en la base.
- Timeout → el script ya usa `--max-time 900`; revisá la red hacia raw.githubusercontent.com.
- Campos nuevos en el JSON (parches nuevos, vías nuevas como Elation/Memory): agregalos a la interfaz y
  al mapeo del frontend (`PATH_FROM_API` en `light-cone.adapter.ts`).

---
name: backend-recurso-nest
description: Cómo crear o modificar un recurso del backend de AstralMeta (NestJS 12 + TypeORM + PostgreSQL) — entidad, servicio que extiende BaseService, controlador con paginación y filtros, y registro en AppModule. Usala siempre que haya que agregar un endpoint, una tabla, una relación, un filtro de búsqueda o tocar cualquier archivo de backend/src, aunque el pedido no diga "módulo".
---

# Recurso nuevo en el backend (NestJS)

El backend vive en `backend/` y sigue arquitectura en capas (Controlador → Servicio → Repositorio TypeORM),
como pide el TRD (SOLID, capas, ORM contra inyección SQL). Copiá el patrón de `src/lightCones/`, que es
el módulo más prolijo.

## Reglas del proyecto

- **ESM**: `package.json` tiene `"type": "module"`, así que todo import relativo termina en `.js`
  (`import { X } from './x.service.js'`). Sin `.js` el build compila pero Node falla al arrancar.
- **Relaciones**: tipá las propiedades relacionadas con `type Relation<T>` de typeorm
  (ver `src/entities/character.entity.ts`); evita errores de importación circular en ESM.
- **IDs del juego**: usá `@PrimaryColumn({ type: 'int' })` con el id que trae la API (no autogenerado) y
  convertí con `parseInt`. Ya hubo un bug por guardarlos como string.
- **Datos anidados del juego** (params, promociones, superposiciones): columna `jsonb`, para devolverlos
  en una sola consulta. Lo que se filtra (nombre, vía, elemento) va en columnas propias.
- **Mensajes** de error y logs en español (`NotFoundException('No se encontró ningún ... con el ID ...')`).
- Formato: Prettier con comillas simples y trailing comma (`pnpm format`); lint con `pnpm lint` (oxlint).

## Pasos

1. **Entidad** `src/<recurso>/<recurso>.entity.ts` (o en `src/entities/` si la comparten varios módulos).
   `synchronize: true` está activo en desarrollo, así que la tabla se crea sola al arrancar.
2. **Servicio** que extiende `BaseService<Entidad>` (`src/common/base.service.ts`): recibe el repositorio
   con `@InjectRepository` y llama `super(repo)`. Así obtiene `paginate(page, limit, where)`, que devuelve
   `{ data, meta: { total, page, last_page } }` (`PaginatedResult`). No reinventes la paginación.
3. **Filtros**: texto con `ILike(\`%${valor}%\`)`. Para valores con acentos (vías, elementos en español)
   usá `Raw(alias => \`unaccent(${alias}) ILIKE unaccent(:p)\`, { p })`. Ojo: la extensión `unaccent`
   tiene que existir en la base (`CREATE EXTENSION IF NOT EXISTS unaccent;`); hoy no la crea el código.
4. **Controlador**:
   - `GET /<recurso>` con `@Query('page', new DefaultValuePipe(1), ParseIntPipe)` y
     `@Query('limit', new DefaultValuePipe(10), ParseIntPipe)` + filtros opcionales.
   - Detalle por id con `@Param('id', ParseIntPipe)`. Ruta preferida: `/:id` (como characters).
   - `POST /<recurso>/sync` si los datos vienen del juego → skill `sincronizar-datos-starrail`.
5. **Módulo**: `TypeOrmModule.forFeature([Entidad])`, exportá el servicio si lo usa la búsqueda global
   (`src/globalSearch/`), y registralo en `imports` de `src/app.module.ts`.
6. Si el recurso se sincroniza, agregalo a `ENDPOINTS` en `scripts/sync-all.sh` respetando las FKs.
7. Probá con `pnpm start:dev` y `curl localhost:3000/<recurso>?limit=2`.

## Seguridad y requisitos pendientes

- Todo endpoint nuevo que escriba datos (POST/PUT/PATCH/DELETE) lleva `@AdminOnly()`
  (`backend/src/auth/admin-only.decorator.ts`, header `x-api-key` contra `ADMIN_API_KEY`). Los GET quedan
  públicos. No uses un guard global.
- Es provisorio: los endpoints de escritura deben quedar detrás de JWT + bcrypt cuando se implemente US-08.
- Lecturas repetidas (tier lists, catálogos) son candidatas a caché en Redis (TRD), que ya corre en Docker.
- Lógica de cálculo de stats (escalado por nivel, builds) necesita tests unitarios con Vitest
  (`pnpm test`), según el TRD y US-05.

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
- **Esquema de base**: nunca vuelvas a activar `synchronize` (está en `src/database/data-options.ts`), y no
  edites migraciones ya commiteadas o aplicadas: creá una nueva.
- **Mensajes** de error y logs en español (`NotFoundException('No se encontró ningún ... con el ID ...')`).
- Formato: Prettier con comillas simples y trailing comma (`pnpm format`); lint con `pnpm lint` (oxlint).

## Pasos

1. **Entidad** `src/<recurso>/<recurso>.entity.ts` (o en `src/entities/` si la comparten varios módulos).
   `synchronize` está apagado: la tabla **no** se crea sola, hace falta una migración (flujo en el paso 1b).

   **1b. Migración** (obligatoria al crear o cambiar una entidad), desde la raíz:
   1. `pnpm --filter backend migration:generate src/database/migrations/NombreCambio` (ruta sin extensión;
      TypeORM antepone el timestamp). No uses `pnpm --filter backend run migration:generate -- <ruta>`:
      pnpm pasa el `--` literal y TypeORM dice que falta el path. Si no hay diferencias imprime
      "No changes in database schema were found" y sale con código 1 (no es un error real).
   2. **Revisá el SQL generado.** Los renombres de columna o tabla salen como `DROP` + `ADD` y se pierden
      los datos: reescribilos a mano con `ALTER TABLE ... RENAME COLUMN ... TO ...` (o `RENAME TO` en tablas),
      tanto en `up` como en `down`.
   3. Aplicala con `pnpm --filter backend migration:run` (o arrancando el backend, que corre las pendientes
      por `migrationsRun: true`) y probá `migration:revert` para comprobar que el `down` funciona.
   4. Commiteá la migración junto con la entidad. La CI (`.github/workflows/ci.yml`) corre
      `pnpm --filter backend migration:check` sobre una base vacía: aplica todo, **falla si una entidad cambió
      sin su migración**, revierte todo y vuelve a aplicar. Para correrlo en local usá una base descartable
      (instrucciones en `scripts/verificar-migraciones.sh`): se niega a correr sobre una base con migraciones.
2. **Servicio** que extiende `BaseService<Entidad>` (`src/common/base.service.ts`): recibe el repositorio
   con `@InjectRepository` y llama `super(repo)`. Así obtiene `paginate(page, limit, where)`, que devuelve
   `{ data, meta: { total, page, last_page } }` (`PaginatedResult`). No reinventes la paginación.
3. **Filtros**: texto con `ILike(\`%${valor}%\`)`. Para valores con acentos (vías, elementos en español)
   usá `Raw(alias => \`unaccent(${alias}) ILIKE unaccent(:p)\`, { p })`. Ojo: la extensión `unaccent`
   la crea la migración `AddUnaccentExtension`.
4. **Controlador**:
   - La validación de query y params la hace el `ValidationPipe` global (`APP_PIPE` en `app.module.ts`,
     creado en `src/common/validation.ts`) contra clases DTO: responde 400 con mensajes en español antes de
     llegar al controlador. No uses `ParseIntPipe`/`DefaultValuePipe` sueltos.
   - `GET /<recurso>` con `@Query() { page, limit, ...filtros }: XxxQueryDto`. El DTO
     (`src/<recurso>/dto/xxx-query.dto.ts`) extiende `PaginationQueryDto` (`src/common/dto/`: page ≥ 1,
     por defecto 1; limit 1-500, por defecto 10) y declara los filtros con `@IsOptional() @IsString()
     @MaxLength(...)`. Todo decorador lleva `message` en español y los números se convierten con
     `@Type(() => Number)` (sin `enableImplicitConversion`). Un parámetro no declarado en el DTO da 400.
   - Detalle por id con `@Param() { id }: IdParamDto`. Ruta preferida: `/:id` (como characters).
   - `POST /<recurso>/sync` si los datos vienen del juego → skill `sincronizar-datos-starrail`.
5. **Módulo**: `TypeOrmModule.forFeature([Entidad])`, exportá el servicio si lo usa la búsqueda global
   (`src/globalSearch/`), y registralo en `imports` de `src/app.module.ts`.
6. Si el recurso se sincroniza, agregalo a `ENDPOINTS` en `scripts/sync-all.sh` respetando las FKs.
7. Probá con `pnpm start:dev` y `curl localhost:3000/<recurso>?limit=2`.

## Seguridad y requisitos pendientes

- Dos guards globales (`src/auth/`) exigen sesión en toda ruta. Un GET público nuevo lleva `@Public()` y se suma
  a `GET_PUBLICOS` en `src/auth/rutas.spec.ts`; sin eso responde 401.
- Todo endpoint nuevo que escriba datos (POST/PUT/PATCH/DELETE) lleva por defecto `@AdminOnly()`: solo una sesión
  con rol `admin`. `rutas.spec.ts` falla si falta.
- `@AdminOrApiKey()` (sesión `admin` o header `x-api-key` con `ADMIN_API_KEY`) es solo para los `POST .../sync` que
  llaman los scripts, y hay que sumar la ruta a `CON_API_KEY` en `src/auth/rutas.spec.ts`.
- Para otros permisos, `@Roles(...)`. El usuario verificado queda en `request.user` (`id`, `email`, `role`).
- Emails: siempre con `normalizeEmail` (`src/users/utils/`). Cambios de clave, rol o estado: por `UsersService`,
  que anula las sesiones en el mismo UPDATE.
- Diseño completo: `docs/specs/us-08-autenticacion.md`.
- Lecturas repetidas (tier lists, catálogos) son candidatas a caché en Redis (TRD), que ya corre en Docker.
- Lógica de cálculo de stats (escalado por nivel, builds) necesita tests unitarios con Vitest
  (`pnpm test`), según el TRD y US-05.
- Si cambias el script Lua del límite de login (`SCRIPT_LIMITE_LOGIN`) o `calcularEspera`, corre también
  `pnpm test:redis` (necesita `REDIS_TEST_URL`, ver la skill `entorno-local`).

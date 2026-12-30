---
name: entorno-local
description: Cómo levantar AstralMeta en local (pnpm, Docker con PostgreSQL y Redis, backend NestJS y web Next.js) y resolver los errores típicos de arranque, conexión a la base o variables de entorno. Usala cuando el usuario quiera correr el proyecto, algo no conecte, falle docker compose, falte un .env o haya dudas de puertos.
---

# Entorno local

Monorepo con pnpm: `backend/` (NestJS) y `web/` (Next.js). Arch Linux, Docker Compose.

## Arranque (todo desde la raíz)

```bash
pnpm install        # un solo pnpm-lock.yaml en la raíz para web y backend
pnpm db:up          # PostgreSQL 15 + Redis 7 (docker compose up -d)
pnpm dev            # backend :3000 y web :4000 en paralelo (o pnpm dev:backend / pnpm dev:web)
pnpm sync           # en otra terminal, carga los datos del juego si la base está vacía
```

El backend aplica las migraciones pendientes al arrancar (`migrationsRun: true`). Para hacerlo a mano o ver
el estado: `pnpm --filter backend migration:run` / `pnpm --filter backend migration:show`.

Dependencias: `pnpm --filter <web|backend> add <paquete>`. No corras `pnpm install` dentro de `web/` o
`backend/` ni crees otro `pnpm-workspace.yaml` o lockfile en subcarpetas: el monorepo tiene uno solo.
Los ajustes de pnpm (`allowBuilds`) van en el `pnpm-workspace.yaml` de la raíz.

## Tests

`pnpm test` corre backend y web (`pnpm test:backend` / `pnpm test:web` por separado). `pnpm test:redis` prueba el
script Lua del límite de login y exige `REDIS_TEST_URL` apuntando a un Redis descartable (ejemplo en el README).
La variable es solo para tests: no va en el `.env` y nunca debe apuntar al Redis de desarrollo.

## Variables de entorno (no se commitean, `.env*` está en .gitignore)

- **Un solo `.env` en la raíz** (`cp .env.example .env`): `DB_HOST`, `DB_PORT` (5433), `DB_USER`,
  `DB_PASSWORD`, `DB_NAME` (`astral_meta`), `PORT`. Lo leen `docker-compose.yml` (con `${...}`) y el
  backend (`envFilePath` en `app.module.ts` busca `../.env` y, como respaldo, `backend/.env`).
- `ADMIN_API_KEY` (en el mismo `.env`): protege los `POST /<recurso>/sync`. Generala con
  `openssl rand -hex 32`. La usan el backend (header `x-api-key`) y `pnpm sync` (la lee del `.env`). Sin ella
  todos los sync dan 401; reiniciá el backend tras agregarla. Solo sirve para los sync, no para editar contenido:
  los `PUT` de tier list, builds y resúmenes exigen una sesión de rol `admin`.
- `JWT_SECRET` (`.env` de la raíz, 32 caracteres o más): firma las sesiones. Sin él, el login y las rutas con
  sesión dan 503; los GET públicos siguen funcionando.
- `REDIS_URL` (opcional): sin ella el backend usa `redis://127.0.0.1:<REDIS_PORT>`. Redis guarda los tokens
  anulados y los intentos de login. Si está caído, las rutas con sesión dan 503 y las públicas siguen.
- `WEB_PROXY_SECRET` (mismo valor en el `.env` de la raíz y en `web/.env.local`) y `CLIENT_IP_HEADER` (solo web):
  hacen que el límite de intentos use la IP del visitante y no la de Next. En local se pueden omitir. En
  producción son necesarias: `CLIENT_IP_HEADER` nombra un header que la plataforma sobrescribe siempre
  (`x-real-ip`, `x-vercel-forwarded-for`), nunca `x-forwarded-for`, y Next no debe ser accesible sin ese proxy.
- Administradores: `pnpm admin:usuario --help`. Compila el backend, así que puede reiniciar un `pnpm dev` abierto.
  Subcomandos: `crear` (`--usuario <nombre>` obligatorio con el rol `user`, opcional con `--rol admin`), `usuario`
  (`--email x --usuario nombre`: asigna o cambia el nombre de usuario con las reglas de 3 a 20 caracteres `a-z 0-9 _ -`
  y los reservados, sin la espera de 30 días de la web; así se le da nombre a los admins anteriores a la US-24), `clave`,
  `rol` (`--rol user` sobre una cuenta sin nombre falla antes de escribir: asignale uno primero con `usuario`),
  `activar` y `desactivar`. La contraseña siempre se pide de forma interactiva (12 caracteres o más, con una mayúscula,
  un número y un carácter especial).
- Borrado de cuentas (US-24): el backend corre todos los días a las 03:00 (hora del servidor, `@nestjs/schedule`) una
  tarea que borra las cuentas `user` con el borrado pedido hace más de 14 días y registra cuántas borró en el log.
- `DIMBREATH_CACHE_DIR` (vacío = `backend/.cache/dimbreath`) y `DIMBREATH_CACHE_TTL_MINUTES` (60; `0` la desactiva):
  caché en disco de las descargas de Dimbreath para evitar el HTTP 429 de GitLab al sincronizar; la copia
  vencida sirve de respaldo si GitLab falla. Para forzar datos nuevos, borrá `backend/.cache`.
- `CLOUDINARY_URL` (opcional, `cloudinary://API_KEY:API_SECRET@CLOUD_NAME`, del dashboard de Cloudinary en Settings -> API Keys):
  el sync de dominios sube ahí las imágenes de enemigos. Sin ella el sync no falla y usa la imagen de la wiki de Fandom.
- `RESEND_API_KEY` y `EMAIL_FROM` (US-24, opcionales en local): envío de emails con Resend. Sin `RESEND_API_KEY`,
  fuera de producción el email (con el código) se escribe en el log del backend; en producción da 503. Sin dominio
  verificado en Resend solo se puede enviar al email del dueño de la cuenta y `EMAIL_FROM` debe ser
  `onboarding@resend.dev`.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` y
  `OAUTH_REDIRECT_BASE_URL` (US-24, `.env` de la raíz, opcionales en local): ingreso con Google y Discord. Si falta
  alguna de un proveedor, sus rutas dan 503 "El ingreso con Google no está disponible." y el resto sigue andando.
  `OAUTH_REDIRECT_BASE_URL` es la URL de la web (`http://localhost:4000` en local); la API arma con ella las URIs de
  retorno, que hay que registrar tal cual en cada consola: `http://localhost:4000/api/auth/oauth/google/callback`
  (Google Cloud, cliente OAuth "Aplicación web", scopes `openid email`) y
  `http://localhost:4000/api/auth/oauth/discord/callback` (Discord Developer Portal, OAuth2 → Redirects; scopes
  `identify email`). Debe coincidir con `NEXT_PUBLIC_SITE_URL` de la web. Los route handlers de Next
  (`web/app/api/auth/oauth/`) llaman a la API con `API_URL`; el navegador nunca habla con la API.
- `web/.env.local` (`cp web/.env.example web/.env.local`): `API_URL=http://localhost:3000/` (con barra final).
- Si agregás una variable, sumala también al `.env.example` correspondiente. Nunca escribas
  contraseñas en `docker-compose.yml`, el README ni los ejemplos.
- `pnpm dev` (y `dev:backend`, `dev:web` y `start:dev`) corre antes `scripts/liberar-puerto.mjs`: cierra
  el server node anterior que tenga el puerto (3000 o `PORT` del `.env`, y 4000) y borra el
  `web/.next/dev/lock` huérfano. Si el puerto lo tiene otro programa que no es node, no lo toca y corta con
  un mensaje: cerralo o cambiá el puerto.
- `pnpm dev` falla en `web` ("pnpm recursive run failed"): casi siempre es un `next dev` anterior que
  quedó corriendo (plan manual, por si el script anterior no alcanza). Buscalo con `ss -ltnp | grep 4000` y cerralo con `kill <PID>`; si no hay proceso pero
  sigue fallando, borrá `web/.next/dev/lock`. Para ver el error real, corré `pnpm dev:web` solo.
- `port is already allocated` al levantar Docker: otro proyecto u otro servicio usa ese puerto.
  Cambiá `DB_PORT` o `REDIS_PORT` en `.env` (en esta máquina Redis usa 6380).
- Los cambios de `docker-compose.yml` se aplican al recrear el contenedor: `docker compose up -d redis`.
- `docker compose` falla con "Falta DB_PASSWORD en .env" si no existe el `.env` de la raíz.
- Postgres solo usa `POSTGRES_PASSWORD` al crear el volumen: cambiar la contraseña después requiere
  `docker compose down -v` (borra los datos) o `ALTER USER` dentro de la base.

## Inconsistencias conocidas (revisalas primero cuando algo no conecta)

- **Puerto de Postgres**: `docker-compose.yml` publica `127.0.0.1:5433:5432` (solo accesible desde esta máquina); desde el host es **5433**. Un `.env`
  viejo con 5432 o `DB_NAME=astralmeta_db` (valores del README anterior) no conecta.
- `unaccent`: si un filtro falla con `function unaccent does not exist`, entrá con
  `docker exec -it astral_meta psql -U admin -d <base>` y corré `CREATE EXTENSION IF NOT EXISTS unaccent;`.
- El arranque falla con `relation ... already exists`: la base tenía tablas creadas por el viejo `synchronize`
  y no tiene la fila de `InitialSchema` en la tabla `migrations`. Registrala como aplicada (insertá en
  `migrations` timestamp `1797719636188`, name `'InitialSchema1797719636188'`) **solo si**
  `pnpm --filter backend migration:generate src/database/migrations/Prueba` contra esa base dice que no hay
  cambios (si genera algo, borrá el archivo creado y revisá la diferencia antes).
- `permission denied` en el socket de Docker: usuario en el grupo `docker` y `newgrp docker`.
- Error de autenticación o conexión con usuario vacío al arrancar: el backend no encontró `.env`
  (hay que arrancarlo desde `backend/`, que es lo que hace `pnpm --filter backend ...`).

Si arreglás una de estas inconsistencias en el repo, actualizá también el README y esta skill.

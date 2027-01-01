# 🚀 AstralMeta - Entorno de Desarrollo Local

Esta guía detalla los pasos exactos para inicializar el proyecto en tu entorno local. Al ser un monorepo, gestionamos tanto el frontend (Next.js) como el backend (NestJS) desde un mismo lugar utilizando pnpm workspaces.

## 📋 Requisitos Previos

Asegúrate de tener instaladas las siguientes herramientas en tu sistema:

- [Node.js](https://nodejs.org/) (v18 o superior).
- [pnpm](https://pnpm.io/es/) (Gestor de paquetes principal del proyecto. Si no lo tienes, instálalo con `npm install -g pnpm`).
- [Docker](https://www.docker.com/) y Docker Compose (Indispensable para levantar PostgreSQL y Redis).
- [Git](https://git-scm.com/).

## 🛠️ Instalación y Configuración Paso a Paso

### 1. Clonar el repositorio

Descarga el código fuente y entra al directorio principal:

```bash
git clone https://github.com/zyperr/AstralMeta.git
cd AstralMeta
```

### 2. Instalar dependencias

Gracias a la configuración del workspace, instalar las dependencias en la raíz configurará simultáneamente los paquetes de las carpetas `web` y `backend`.

```bash
pnpm install
```

### 3. Variables de Entorno

Las credenciales no se suben a GitHub. Hay un único `.env` en la raíz, que comparten Docker y el backend, y uno propio de la web:

```bash
cp .env.example .env                 # completá DB_PASSWORD con la contraseña que quieras
cp web/.env.example web/.env.local
```

Docker crea la base con esos datos la primera vez que arranca el volumen. Si cambiás la contraseña después, tenés que recrear el volumen (`docker compose down -v`, borra los datos) o cambiarla dentro de Postgres.

### 4. Levantar la Infraestructura (Bases de Datos)

Vuelve a la raíz del proyecto (`AstralMeta/`) y arranca los contenedores de PostgreSQL y Redis en segundo plano:

```bash
pnpm db:up   # equivale a: docker compose up -d
```

> **Nota de permisos (Linux):** Si Docker arroja un error de `permission denied` al intentar conectar con el socket, asegúrate de que tu usuario pertenece al grupo `docker` y actualiza la sesión ejecutando `newgrp docker`.

## 🚀 Arrancar la Aplicación

Desde la raíz del monorepo (ambos procesos tienen hot-reload):

```bash
pnpm dev            # backend (http://localhost:3000) y web (http://localhost:4000) juntos
pnpm dev:backend    # solo el backend
pnpm dev:web        # solo la web
pnpm sync           # con el backend levantado, carga los datos del juego en la base
```

> `pnpm sync` requiere `ADMIN_API_KEY` en el `.env` de la raíz (generala con `openssl rand -hex 32` y reiniciá el backend): los endpoints `POST /<recurso>/sync` la exigen en el header `x-api-key`. La clave solo sirve para esos sync, no para editar contenido: la tier list, las builds y los resúmenes se guardan con una sesión de administrador.

### Crear un administrador

Los jugadores se registran solos en `/registro`, pero esas cuentas son de rol `user`: un administrador solo se crea con este comando. No hay credenciales por defecto. Agrega `JWT_SECRET` al `.env` de la raíz (genéralo con `openssl rand -hex 32`), reinicia el backend y crea la cuenta:

```bash
pnpm admin:usuario crear --email tu@email.com --rol admin --usuario tu_nombre   # pide la contraseña sin mostrarla
pnpm admin:usuario --help                                                       # cambiar clave, rol o nombre de usuario, activar, desactivar
```

`--usuario` (de 3 a 20 caracteres: `a-z`, `0-9`, `_` y `-`) es opcional con `--rol admin` y obligatorio con `--rol user`. Para ponerle nombre a un administrador que ya existe: `pnpm admin:usuario usuario --email tu@email.com --usuario tu_nombre`.

Después entra en `http://localhost:4000/admin/login`.

### Usar el panel

El panel edita lo que no viene del juego: las tier lists, y la build y el resumen de cada personaje. Primero hay que cargar los datos con `pnpm sync`.

1. En **Contenido** (`/admin`) ves qué falta cargar y eliges una tier list o un personaje.
2. Edita. Nada cambia en la web hasta que toques **Publicar**, que pide el parche (por ejemplo, `3.8`).
3. **Descartar** vuelve a lo último publicado.
4. Para borrar un contenido, tócale **Vaciar** al final del editor y después **Publicar**: pide confirmación y no se puede deshacer.

| Aviso | Qué hacer |
|---|---|
| "Este contenido cambió desde que lo abriste" | Alguien publicó antes. Carga la versión nueva y repite tus cambios: no se guardó nada |
| "Tu sesión venció" | Inicia sesión en otra pestaña y vuelve a publicar: tus cambios siguen ahí |
| "No recibimos respuesta del servicio y no sabemos si se publicó" | Vuelve a publicar: si ya estaba guardado, no se repite |
| "No se puede editar esta build" | Hay estadísticas guardadas que ya no son válidas y publicar las borraría. Ejecuta `pnpm sync`; si sigue, corrige la build con `PUT /characters/:id/builds` |

> En `pnpm dev`, las herramientas de depuración de React envían al navegador datos que lee el servidor, incluido el token de sesión. No expongas ese servidor fuera de tu equipo. Con `next build` y `next start` no ocurre.

Otros comandos de la raíz: `pnpm db:up` / `pnpm db:down` (Docker), `pnpm lint`, `pnpm build`, `pnpm test`.

### Tests

```bash
pnpm test           # backend y web
pnpm test:backend   # solo el backend
pnpm test:web       # solo la web
pnpm test:redis     # script Lua del límite de login, contra un Redis real
pnpm test:pg        # bloqueos y consultas de personajes, contra un PostgreSQL real
```

`pnpm test:redis` exige `REDIS_TEST_URL` con un Redis descartable (nunca el de desarrollo). Por ejemplo:

```bash
docker run --rm -d --name redis_pruebas -p 127.0.0.1:6399:6379 redis:7-alpine
REDIS_TEST_URL=redis://127.0.0.1:6399 pnpm test:redis
docker stop redis_pruebas
```

`pnpm test:pg` prueba los bloqueos y las consultas de los personajes del jugador contra un PostgreSQL real. Exige
`PG_TEST_URL` con una base descartable cuyo nombre incluya `test` (nunca la de desarrollo); sin la variable, esos tests se saltean:

```bash
docker run -d --rm --name astralmeta_pg_test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=astral_meta_test -p 127.0.0.1:55432:5432 postgres:15-alpine
PG_TEST_URL=postgres://postgres:test@127.0.0.1:55432/astral_meta_test pnpm test:pg
docker stop astralmeta_pg_test
```

> Instalá dependencias siempre desde la raíz (`pnpm install`): hay un único `pnpm-lock.yaml` para todo el monorepo.
> Para agregar una dependencia a un proyecto: `pnpm --filter web add <paquete>` o `pnpm --filter backend add <paquete>`.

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

### 3. Variables de Entorno (Backend)

Por motivos de seguridad, los archivos `.env` no se suben a GitHub. Copiá los ejemplos:

```bash
cp backend/.env.example backend/.env
cp web/.env.example web/.env.local
```

Los valores de `backend/.env.example` ya coinciden con `docker-compose.yml` (Postgres en el puerto **5433** del host, base `astral_meta`).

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

Otros comandos de la raíz: `pnpm db:up` / `pnpm db:down` (Docker), `pnpm lint`, `pnpm build`, `pnpm test`.

> Instalá dependencias siempre desde la raíz (`pnpm install`): hay un único `pnpm-lock.yaml` para todo el monorepo.
> Para agregar una dependencia a un proyecto: `pnpm --filter web add <paquete>` o `pnpm --filter backend add <paquete>`.

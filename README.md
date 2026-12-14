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

Por motivos de seguridad, las credenciales de la base de datos no están subidas a GitHub. Debes configurar tu propio archivo local para que NestJS pueda comunicarse con Docker:

1. Entra a la carpeta `backend/`.
2. Crea un archivo llamado `.env`.
3. Pega exactamente esta configuración:

```
DB_HOST=localhost
DB_PORT=5432
DB_USER=admin
DB_PASSWORD=adminpassword
DB_NAME=astralmeta_db
```

### 4. Levantar la Infraestructura (Bases de Datos)

Vuelve a la raíz del proyecto (`AstralMeta/`) y arranca los contenedores de PostgreSQL y Redis en segundo plano:

```bash
docker compose up -d
```

> **Nota de permisos (Linux):** Si Docker arroja un error de `permission denied` al intentar conectar con el socket, asegúrate de que tu usuario pertenece al grupo `docker` y actualiza la sesión ejecutando `newgrp docker`.

## 🚀 Arrancar la Aplicación

Para comenzar a desarrollar, necesitas levantar ambos entornos en terminales separadas. Ambos procesos cuentan con Hot-Reload, por lo que cualquier cambio en el código se reflejará automáticamente.

### Terminal 1: Backend (NestJS)

```bash
cd backend
pnpm run start:dev
```

El servidor de la API iniciará y estará escuchando peticiones en `http://localhost:3000`.

### Terminal 2: Frontend (Next.js)

```bash
cd web
pnpm run dev
```

La interfaz gráfica de usuario estará disponible en `http://localhost:3001` (o el puerto consecutivo que asigne Next.js).

## 🛑 Comandos Útiles de Mantenimiento

- **Apagar la base de datos:** (Desde la raíz del proyecto)

```bash
docker compose down
```

- **Apagar la base de datos y borrar los volúmenes** (⚠️ Peligro: borra los datos guardados):

```bash
docker compose down -v
```

- **Ver los logs de los contenedores en tiempo real:**

```bash
docker compose logs -f
```

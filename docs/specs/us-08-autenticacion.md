# US-08: Autenticación, roles y revocación de sesiones

- **Estado:** aprobada e implementada el 2026-12-26; pendiente la revisión independiente
- **Fecha:** 2026-12-26
- **Habilita:** US-07 (panel de administración)
- **Esquemas de referencia:** `docs/schemes/`

## 1. Propuesta

**Problema.** Los endpoints de escritura se protegen con una única clave compartida (`ADMIN_API_KEY`). No identifica a una persona, no vence y no distingue roles.

**Resultado.** Una sola tabla `users` para usuarios normales y administradores, con inicio de sesión por JWT, permisos por rol y sesiones que se pueden anular al instante.

**Fuera de alcance:** registro público, verificación de correo, recuperación de contraseña, segundo factor, refresh tokens y editores de contenido (US-07). La tabla y los permisos ya admiten usuarios normales; el registro se abre cuando exista una función que lo necesite.

## 2. Especificación

### Criterios de aceptación del backlog

1. Autenticación basada en JWT.
2. Contraseñas cifradas con bcrypt.
3. Uso de ORM (Hibernate/TypeORM) para mitigar inyección SQL.
4. Los endpoints de solo lectura permanecen públicos.

### Requisitos

**Usuarios y contraseñas**

| ID | Requisito |
|---|---|
| R1 | `users` guarda usuarios normales y administradores. Se distinguen por `role`, que admite `user` (por defecto) o `admin`. |
| R2 | `id` es un UUID generado por PostgreSQL. |
| R3 | `email` es único y se guarda sin espacios externos y en minúsculas. Lo garantizan la aplicación y un `CHECK` en la base. |
| R4 | La contraseña se guarda solo como hash bcrypt (costo 12) y no aparece en respuestas ni en logs. |
| R5 | La contraseña tiene entre 12 caracteres y 72 bytes. bcrypt ignora lo que pasa de 72 bytes, así que se rechaza en lugar de truncarla. Desde la US-24 (R1) también exige una mayúscula, un número y un carácter especial. |

**Inicio de sesión**

| ID | Requisito |
|---|---|
| R6 | `POST /auth/login` con credenciales válidas emite un JWT de 8 horas en la cookie `access_token` y actualiza `last_login_at`. |
| R7 | Email inexistente, contraseña incorrecta y cuenta desactivada dan el mismo `401` y el mismo mensaje. Siempre se ejecuta una comparación bcrypt, para no revelar por tiempo qué cuentas existen. |
| R8 | Límite por ventana deslizante de 60 segundos: 25 intentos por IP y 5 por par IP + email. Al superarlo responde `429` con `Retry-After`, antes de ejecutar bcrypt. |

**Sesión y revocación**

| ID | Requisito |
|---|---|
| R9 | Un token vencido, alterado o con otra firma, emisor, audiencia o algoritmo se rechaza con `401`. |
| R10 | `POST /auth/logout` anula ese token al instante. Una copia robada del mismo token recibe `401`. Las sesiones en otros dispositivos siguen abiertas. |
| R11 | Cambiar la contraseña, desactivar la cuenta o cambiar el rol anula todos los tokens del usuario al instante. Reactivar la cuenta no revive tokens anteriores. |
| R12 | Si PostgreSQL o Redis no responden, las rutas protegidas se rechazan con `503`. Las rutas públicas no dependen de Redis. |

**Permisos y configuración**

| ID | Requisito |
|---|---|
| R13 | Toda ruta exige sesión salvo que esté marcada como pública. Un test recorre las rutas registradas y falla si una escritura queda pública, excepto `POST /auth/login`. |
| R14 | Un usuario con rol `user` recibe `403` en las rutas de administración. |
| R15 | Los `GET` actuales responden igual que antes, sin credenciales. |
| R16 | `pnpm sync` sigue funcionando con `ADMIN_API_KEY`. Desde la US-07, los `PUT` de contenido exigen sesión de `admin`. |
| R17 | Sin `JWT_SECRET`, o con menos de 32 caracteres, el login y las rutas con sesión se rechazan. Las públicas siguen funcionando. |
| R18 | Ninguna consulta arma SQL concatenando datos de entrada. |

**Web**

| ID | Requisito |
|---|---|
| R19 | El token nunca es accesible para el JavaScript del navegador. |
| R20 | Entrar a `/admin` sin sesión redirige a `/admin/login`; con rol `user` se deniega. Estas páginas no se indexan. |

## 3. Diseño

### Tabla `users`

| Columna | Tipo | Restricciones |
|---|---|---|
| `id` | uuid | PK, `DEFAULT gen_random_uuid()` |
| `email` | text | `NOT NULL`, `UNIQUE`, `CHECK` de email no vacío e igual a `lower(btrim(email))` |
| `password_hash` | text | `NOT NULL`; excluida de las consultas por defecto en la entidad |
| `role` | text | `NOT NULL DEFAULT 'user'`, `CHECK` en `user`, `admin` |
| `is_active` | boolean | `NOT NULL DEFAULT TRUE` |
| `token_version` | integer | `NOT NULL DEFAULT 1`, `CHECK >= 1` |
| `password_changed_at` | timestamptz | `NOT NULL DEFAULT now()` |
| `last_login_at` | timestamptz | Admite `NULL` |
| `created_at`, `updated_at` | timestamptz | `NOT NULL DEFAULT now()`; `updated_at` por trigger |

Los datos propios de los usuarios normales (por ejemplo, equipos guardados) irán en tablas aparte con una clave foránea a `users.id`.

### Revocación: dos mecanismos con alcances distintos

| Evento | Mecanismo | Alcance |
|---|---|---|
| Cerrar sesión | Denylist en Redis: `auth:deny:<jti>`, con TTL igual al tiempo que le queda al token | Solo ese token |
| Cambio de contraseña, desactivación o cambio de rol | `token_version + 1` en PostgreSQL, en el mismo `UPDATE` | Todos los tokens del usuario |

La denylist requiere que cada token tenga un identificador, así que el JWT suma `jti` a los campos de los esquemas: `sub`, `ver`, `jti`, `iss`, `aud`, `iat` y `exp`. El rol no va en el token.

**Persistencia de Redis.** Si Redis pierde la denylist, los tokens anulados vuelven a servir hasta vencer. Por eso se activa AOF (`appendonly yes`, `appendfsync always`) y se usa `noeviction`. En `docker-compose.yml` el puerto queda limitado a `127.0.0.1`; hoy se publica en todas las interfaces y sin contraseña. En producción, Redis lleva contraseña y red privada o TLS.

**Fallos de Redis.** El límite de intentos usa un respaldo en memoria, porque perder contadores solo afloja el límite. La denylist no tiene respaldo: ignorarla aceptaría tokens anulados, así que se responde `503`.

### Orden de evaluación

1. `JwtAuthGuard` (global): si la ruta es pública, pasa. Si la ruta acepta API key y llega `x-api-key`, decide la API key. En otro caso valida cookie, firma, forma del payload, denylist y estado en PostgreSQL.
2. `RolesGuard` (global): compara el rol leído de PostgreSQL en esa petición con `@Roles(...)`.
3. `LoginRateLimitGuard`: solo en `POST /auth/login`.

`@AdminOnly()` exige sesión de `admin` y `@AdminOrApiKey()` acepta además la API key, solo para los sync (separados en la US-07). Los `GET` actuales se marcan con `@Public()`.

### Límite de intentos de login

Sigue `docs/schemes/LoginRateLimitGuard.html`:

- **Claves:** `rl:login:ip:{ip}` y `rl:login:pair:{ip}:{hash}`. La IP pierde el prefijo `::ffff:` y el hash es SHA-256 del email normalizado, truncado a 32 caracteres hexadecimales.
- **Script Lua atómico** con el reloj de Redis. Evalúa primero la IP (25) y después el par (5), y solo incrementa si ambos pasan. Los contadores vencen a los 125 segundos.
- **Estimación:** `anterior × (60 - transcurridos) / 60 + actual`. Se bloquea si la estimación más 1 supera el límite.
- **Respaldo en memoria** si Redis falla: hasta 10.000 entradas. Purga las vencidas y, si sigue lleno, responde `429` con `Retry-After: 60`.
- **Mensaje único:** "Demasiados intentos. Inténtalo de nuevo en unos segundos."

### Endpoints y comando

| Ruta | Acceso |
|---|---|
| `POST /auth/login` | Pública, con límite de intentos |
| `POST /auth/logout` | Con sesión |
| `GET /auth/me` | Con sesión; devuelve `id`, `email` y `role` |

`pnpm admin:usuario` crea usuarios, cambia contraseña o rol, y activa o desactiva cuentas. Pide la contraseña de forma interactiva, sin mostrarla. No hay credenciales por defecto.

### Web

```
Navegador -> servidor de Next -> NestJS
 (cookie httpOnly)   (reenvía la cookie)
```

- `/admin/login` y una página `/admin` mínima con el usuario y "Cerrar sesión".
- Cookie `httpOnly`, `sameSite=strict`, `secure` en producción y `path=/`.
- Cada página y cada Server Action de administración verifica la sesión contra `GET /auth/me`, sin caché.
- **IP real:** todas las conexiones llegan a NestJS desde la IP de Next, así que sin este dato 25 fallos de un atacante bloquearían el login de todos. Next lee la IP del header que fija la plataforma (`CLIENT_IP_HEADER`, sin valor por defecto) y la envía en `x-client-ip` junto con `WEB_PROXY_SECRET`. Sin secreto válido, NestJS ignora el header y usa la IP de la conexión. En producción, si falta la configuración, ambos lo avisan en el log.
- **CSRF:** el `Origin` se comprueba en Next, que recibe el del navegador. Login y logout son Server Actions, que ya lo comparan con `Host`. NestJS no lleva un guard de `Origin`, porque `fetch` en Node no envía ese header.
- **Borrado de la cookie:** usa las mismas opciones que la emisión, desde una única constante, y sin `domain`.
- **Caché:** toda llamada autenticada usa `cache: 'no-store'`, las rutas de `/admin` son dinámicas y NestJS responde `/auth/*` con `Cache-Control: no-store`.

### Diferencias con los esquemas

| Esquema | Especificación | Motivo |
|---|---|---|
| El navegador llama a NestJS con CORS y `credentials: include` | Pasa por el servidor de Next, que reenvía la cookie | Es como funciona hoy la web. Con dominios distintos en producción (por ejemplo, Vercel y Render), una cookie `sameSite=strict` no se enviaría a la API |
| Redis no participa en la revocación | Guarda la denylist | Pedido del 2026-12-26, para anular una sola sesión al salir |
| JWT sin `jti` | Con `jti` | Lo necesita la denylist |
| `pnpm sync` llega a los guards sin regla definida | Rutas con API key aceptada | Con un guard global, el sync recibiría `401` por no tener cookie |
| Web en `localhost:3001` | `localhost:4000` | Es el puerto real del proyecto |
| Con la ventana actual llena, `Retry-After` llega hasta el fin de la ventana | Suma lo que tarda en bajar el peso de esa ventana | Con 5 intentos en la ventana actual, al cambiar de ventana la estimación sigue en 5 y el intento se bloquea otros 12 segundos |
| "No tenés permisos para esta acción" | "No tienes permisos para esta acción" | Los textos del producto usan tuteo |

### Dependencias nuevas (backend)

`@nestjs/jwt`, `bcrypt`, `cookie-parser`, `redis`, y los tipos de `bcrypt` y `cookie-parser` (desarrollo). La web no suma ninguna. Variables nuevas del backend: `JWT_SECRET`, `REDIS_URL` y `WEB_PROXY_SECRET`. De la web: `WEB_PROXY_SECRET` (mismo valor) y `CLIENT_IP_HEADER`.

### Límites aceptados

- Con `next dev`, la depuración de React envía al navegador lo que leen los componentes de servidor, incluido el token. R19 se cumple en producción.
- El límite por IP cuenta cada dirección IPv6 completa, así que quien controle un bloque puede rotarlas.
- Mientras la sesión está abierta, un token robado sirve. Lo mitigan HTTPS, la cookie `httpOnly` y el vencimiento a las 8 horas.
- El límite por par IP + email no frena un ataque repartido entre muchas IP contra una misma cuenta. Lo mitiga el mínimo de 12 caracteres.
- Al terminar la US-07, la API key se limita a los `/sync`.

## 4. Tareas

Los tests de cada tarea se escriben antes que el código.

- [x] **T1. Usuarios** (R1 a R5): entidad, migración, hash y comando `pnpm admin:usuario`.
- [x] **T2. Redis** (R8, R12): cliente, persistencia, puerto local y límite de intentos con script Lua y respaldo en memoria.
- [x] **T3. Sesión** (R6, R7, R9, R10, R11, R17): login, logout, `me`, `token_version` y denylist.
- [x] **T4. Permisos** (R13 a R16): guards globales, `@Public()`, `@Roles()`, API key y test que recorre las rutas.
- [x] **T5. Web** (R19, R20): login, cierre de sesión, reenvío de cookie e IP, y página `/admin`.
- [x] **T6. Documentación:** `.env.example`, `README.md` y las skills `entorno-local` y `backend-recurso-nest`.

R18: las consultas `items.service.ts:164` y `lightCone.service.ts:124` ya usan parámetros. Las consultas nuevas se revisan en cada tarea.

## 5. Verificación

- `pnpm lint`, `pnpm test`, `pnpm --filter backend run build`, `pnpm --filter web exec tsc --noEmit` y `migration:check`.
- **Script Lua del límite de login:** `pnpm test:redis` contra un Redis descartable (`REDIS_TEST_URL`): límites, bloqueos, vencimiento, concurrencia y mismo resultado que `calcularEspera`.
- La CI corre `pnpm lint`, `pnpm test` y `pnpm test:redis`.
- **Token robado:** copiar el token, cerrar sesión y comprobar que la copia recibe `401`, también después de reiniciar Redis.
- **Cuenta desactivada:** desactivarla con la sesión abierta y comprobar que la petición siguiente recibe `401`.
- **Redis caído:** las rutas protegidas dan `503` y los `GET` públicos siguen respondiendo.
- `pnpm sync --desde domains` con la API key.
- Capturas de `/admin/login` a 300, 360, 640, 830 y 1280 px.
- Revisión de seguridad independiente antes de cerrar la historia.

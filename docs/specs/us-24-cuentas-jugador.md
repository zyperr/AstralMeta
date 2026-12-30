# US-24: Cuentas de jugador

- **Estado:** aprobada el 2026-12-28; en implementación en `feat/us-24-cuentas-jugador`
- **Fecha:** 2026-12-28
- **Depende de:** US-08 (autenticación, roles y revocación), ya en `desarrollo`
- **Habilita:** US-16 (vincular UID y sincronizar con Enka), US-25 (perfil público), US-15 (OCR de reliquias)

## 1. Propuesta

**Problema.** Solo los administradores tienen cuenta (`pnpm admin:usuario`). Un jugador no puede registrarse, así que no hay a quién vincular un UID ni un perfil.

**Resultado.** Cualquier jugador crea una cuenta con email y contraseña (verificada con un código de un solo uso) o con Google o Discord, elige un nombre de usuario y administra su cuenta: métodos de acceso, contraseña, nombre de usuario y borrado.

**Principio:** guardar el mínimo de datos. De Google y Discord solo se guarda el identificador del proveedor y el email verificado; ni nombre, ni foto, ni tokens del proveedor.

**Fuera de alcance:** perfil público (US-25), vínculo de UID (US-16), cambiar el email, autenticación en dos pasos, otros proveedores, gestión de usuarios desde el panel admin.

### Cómo queda la serie

| Historia | Contenido |
|---|---|
| US-24 | Cuentas de jugador (esta) |
| US-16 | Vincular el UID verificado por firma del juego y sincronizar el showcase desde Enka (reemplaza a HoYoLAB) |
| US-25 | Perfil público compartible: personajes, favoritos, equipos por modo, build comparada con la recomendada |
| US-15 | OCR de reliquias como otra fuente del inventario, al final |

## 2. Especificación

### Decisiones del usuario (2026-12-28)

- Registro con email y contraseña, verificado con un código de un solo uso enviado por email.
- OAuth con Google y con Discord, pidiendo el mínimo de datos. Discord con `identify email`.
- Emails con Resend.
- Incluye "olvidé mi contraseña".
- El nombre de usuario se elige al registrarse, también después del primer ingreso con Google o Discord.
- Nombre de usuario cambiable cada 30 días.
- Una cuenta puede tener varios métodos de acceso y vincularlos o quitarlos.
- Una cuenta que nunca ingresó el código queda pendiente: puede pedir un código nuevo cuando quiera.
- Borrar la cuenta tiene 14 días de gracia.
- Sesión de 8 h, o 30 días si marca "Recordarme".
- Login unificado para jugadores y administradores.
- Identificador interno UUID (ya existente); identificador público el nombre de usuario.
- Las cuentas admin no entran con Google ni Discord (R37, R38).
- Los admins existentes reciben su nombre de usuario con `pnpm admin:usuario` (R39).
- Todavía no hay dominio para Resend: se desarrolla con el modo log (R35) y enviando al email del dueño de la cuenta de Resend. Producción necesita el dominio verificado.

### Requisitos

**Registro con email**

| ID | Requisito |
|---|---|
| R1 | El registro pide email, contraseña y nombre de usuario. La contraseña tiene de 12 caracteres a 72 bytes e incluye al menos una mayúscula, un número y un carácter especial (los espacios no cuentan); vale para toda contraseña nueva (registro, recuperación, cambio y `pnpm admin:usuario`) y las anteriores siguen sirviendo para ingresar. Un indicador muestra los requisitos cumplidos y una seguridad orientativa que no bloquea. `/registro` ofrece también Google y Discord. |
| R2 | Al registrarse se envía un código de 6 dígitos al email. Vence a los 15 minutos, sirve una sola vez y se guarda como hash. |
| R3 | Cada código admite 5 intentos, contados de forma atómica aunque lleguen en paralelo; al quinto fallo queda anulado y hay que pedir otro. Verificar el email y restablecer la contraseña tienen además un límite por IP. |
| R4 | Reenviar el código: como mucho 1 por minuto y 5 por hora por email. Un código nuevo anula el anterior. |
| R5 | Una cuenta sin verificar no puede iniciar sesión: el login la lleva a ingresar el código o pedir uno nuevo. |
| R6 | El registro no revela si un email ya existe: siempre responde "Te enviamos un código". Si la cuenta ya existía y estaba verificada, el email avisa "Ya tenés una cuenta" en lugar de un código. El nombre de usuario se reserva recién al verificar: hasta entonces la cuenta pendiente guarda uno provisorio (`usuario-` y 12 caracteres al azar), para que la disponibilidad del nombre tampoco delate si el email tiene cuenta (Judgment Day, JD-B-001). |
| R7 | Si un email está pendiente y alguien se registra de nuevo con él, se reemplaza la contraseña pendiente y se envía un código nuevo. Verificar el email exige el código, el nombre de usuario elegido **y la contraseña vigente** de la cuenta pendiente (si el nombre está tomado responde 409 sin gastar el código): quien pisó el registro no puede dejar su contraseña en la cuenta de otro (Judgment Day, JD-A-002). |

**Nombre de usuario**

| ID | Requisito |
|---|---|
| R8 | De 3 a 20 caracteres: `a-z`, `0-9`, `_` y `-`. Se guarda en minúsculas y es único. |
| R9 | Hay una lista de nombres reservados (por ejemplo `admin`, `api`, `perfil`, `cuenta`, `ingresar`, `registro`, `astralmeta`). |
| R10 | Se puede cambiar una vez cada 30 días. Tras el cambio, el nombre anterior queda libre. |
| R11 | El formulario avisa si el nombre está tomado antes de enviar (consulta de disponibilidad con límite de pedidos). |

**Google y Discord**

| ID | Requisito |
|---|---|
| R12 | Google pide solo `openid email`; Discord pide solo `identify email`. |
| R13 | Se guarda `(proveedor, id del proveedor)` y el email informado. El id de Google es `sub`; el de Discord, `id`. Nunca se identifica a nadie por el email. |
| R14 | Si el proveedor informa el email como no verificado, el ingreso se rechaza con un mensaje que pide verificarlo en ese proveedor. |
| R15 | El flujo usa `state` y PKCE, y el `state` vence a los 10 minutos y sirve una vez. |
| R16 | Si el método ya está vinculado a una cuenta, inicia sesión en ella. |
| R17 | Si no está vinculado y no hay sesión: si ya existe una cuenta con ese email, no se une sola; se muestra "Ya existe una cuenta con ese email. Ingresá y vinculá Google/Discord desde tu cuenta." Si no existe, se pide el nombre de usuario y se crea la cuenta, ya verificada. |
| R18 | Los tokens del proveedor se usan una sola vez para leer la identidad y no se guardan. |

**Inicio de sesión y sesiones**

| ID | Requisito |
|---|---|
| R19 | Una sola página `/ingresar` para jugadores y administradores, con email y contraseña, Google y Discord. `/admin/login` redirige a `/ingresar`. |
| R20 | "Recordarme" desmarcado: la sesión dura 8 h. Marcado: 30 días. |
| R21 | Se mantiene lo de la US-08: límite de intentos de login, cierre de sesión con denylist y `token_version` para cerrar todas las sesiones. |

**Contraseña olvidada**

| ID | Requisito |
|---|---|
| R22 | "Olvidé mi contraseña" envía un código con las mismas reglas que R2-R4 y siempre responde igual, exista o no el email. |
| R23 | Con el código correcto se elige una contraseña nueva; se cierran todas las sesiones y llega un email de aviso. |
| R24 | Si la cuenta no tenía contraseña (solo Google o Discord), este flujo le crea una. |

**Configuración de la cuenta (`/cuenta`)**

| ID | Requisito |
|---|---|
| R25 | Muestra email, nombre de usuario y métodos de acceso vinculados. |
| R26 | Vincular Google o Discord con la sesión iniciada. Si ese método ya está en otra cuenta, se rechaza. |
| R27 | Quitar un método o la contraseña, salvo que sea el último. Exige una confirmación reciente de identidad de esa sesión (10 minutos, ver R29) y avisa por email, en segundo plano, de qué cambió y qué hacer si no fue la persona. Vincular un método (R26) pide lo mismo. Un admin recibe su propio error (R37) antes que el de la confirmación. |
| R28 | Cambiar la contraseña pide la actual (o un código si no tenía) y cierra las demás sesiones. |

**Borrado de cuenta**

| ID | Requisito |
|---|---|
| R29 | Borrar pide confirmar la identidad (contraseña, o volver a ingresar con el proveedor en los últimos 10 minutos) y escribir el nombre de usuario. La confirmación es por usuario **y sesión** (`jti`) y dura 10 minutos: la del dueño no le sirve a otra sesión abierta de la misma cuenta. `POST /account/confirm` con la contraseña (mismo límite de 10 comprobaciones por hora que cambiar la contraseña y borrar) o el modo `confirmar` de OAuth la dejan; vincular y quitar métodos la comprueban sin gastarla; borrar una cuenta sin contraseña la gasta. `GET /account` informa `identidadConfirmada`. El `state` de `vincular` y `confirmar` guarda la `token_version` y el `jti` de la sesión que lo inició: si cambió la versión o el `jti` está revocado, el callback responde 400 `oauth_invalido` sin vincular ni confirmar. El modo `confirmar` pide `prompt=select_account` a Google y `prompt=consent` a Discord; no garantiza que pidan la contraseña (Google no lo ofrece). |
| R30 | La cuenta queda programada para borrarse en 14 días, se cierran todas las sesiones y llega un email con la fecha. Durante la gracia, el nombre de usuario sigue tomado y lo que publique la cuenta no se muestra. |
| R31 | Iniciar sesión durante la gracia ofrece cancelar el borrado. |
| R32 | Una tarea diaria borra definitivamente las cuentas vencidas: usuario, métodos vinculados, códigos y todo lo que dependa de la cuenta. |
| R33 | Las cuentas `admin` no se pueden borrar desde la web. |

**Cuentas admin**

| ID | Requisito |
|---|---|
| R37 | Una cuenta `admin` entra solo con email y contraseña: no puede vincular Google ni Discord, y un método ya vinculado no le da acceso. |
| R38 | La sesión de un `admin` dura como máximo 8 h, aunque marque "Recordarme". |
| R39 | `pnpm admin:usuario` asigna o cambia el nombre de usuario de un admin, con las reglas de R8 y R9. Se usa para los admins que ya existen. |

**Emails**

| ID | Requisito |
|---|---|
| R34 | Emails en español, en texto y HTML simple: código de verificación, "ya tenés una cuenta", código de contraseña, aviso de contraseña cambiada, aviso de borrado programado. |
| R35 | En desarrollo, sin `RESEND_API_KEY`, el email se escribe en el log del backend en lugar de enviarse. |
| R36 | Registro, reenvío y "olvidé mi contraseña" responden enseguida con su 202 y envían el email en segundo plano; si Resend falla, se registra en el log (sin el email ni el código) y **el cupo del límite de envío no se devuelve**: hay que esperar el minuto. Solo se devuelve si falla el trabajo previo al envío (base caída, 409). Así la respuesta (y el 429 siguiente) no delata qué emails tienen cuenta (R6, R22). Decisión del usuario tras Judgment Day; reemplaza el 503. |

## 3. Diseño

### Base de datos (una migración)

**`users` (cambios)**

| Columna | Cambio |
|---|---|
| `password_hash` | pasa a aceptar `NULL` (cuentas solo con Google o Discord) |
| `username` | nueva, `text`, única, CHECK de formato y minúsculas; `NULL` solo para admins existentes hasta que elijan uno |
| `username_changed_at` | nueva, `timestamptz` nula |
| `email_verified_at` | nueva, `timestamptz` nula; la migración la completa con `created_at` para las cuentas existentes |
| `deletion_scheduled_at` | nueva, `timestamptz` nula |

**`user_identities`** (nueva): `id` uuid, `user_id` → `users` con borrado en cascada, `provider` (`google` \| `discord`), `provider_user_id`, `email`, `created_at`. Únicos: `(provider, provider_user_id)` y `(user_id, provider)`.

**`email_codes`** (nueva): `id` uuid, `user_id` → `users` con cascada, `purpose` (`verify_email` \| `reset_password`), `code_hash`, `attempts`, `expires_at`, `consumed_at`, `created_at`. Un código activo por usuario y propósito.

### Endpoints (todos bajo `/auth`, públicos salvo indicación)

| Método y ruta | Qué hace |
|---|---|
| `POST /auth/register` | R1, R6, R7 |
| `POST /auth/verify-email` | valida el código e inicia sesión |
| `POST /auth/verify-email/resend` | R4 |
| `GET /auth/username-available?u=` | R11 |
| `POST /auth/login` | agrega `remember`; rechaza cuentas sin verificar con un código propio |
| `POST /auth/password/forgot` y `POST /auth/password/reset` | R22-R24 |
| `GET /auth/oauth/:provider/start` y `GET /auth/oauth/:provider/callback` | R12-R18; `?modo=vincular` (R26, pide confirmación reciente, R27) y `?modo=confirmar` (R29) con sesión |
| `POST /auth/oauth/complete` | elige el nombre de usuario tras el primer ingreso con proveedor; si falla por una dependencia (503), el pendiente vuelve a Redis con el tiempo que le quedaba |
| `GET /account` (sesión) | R25; `identidadConfirmada` (R29) |
| `POST /account/confirm` (sesión) | R29: confirma con la contraseña; 204, 401, 429; sin contraseña, 400 |
| `PATCH /account/username`, `PUT /account/password` (sesión) | R10, R28 |
| `DELETE /account/identities/:provider` y `DELETE /account/password` (sesión) | R27: 403 `reautenticacion_requerida` sin confirmación reciente de esta sesión |
| `POST /account/delete` y `POST /account/delete/cancel` (sesión) | R29-R31 |

**Proveedores sin librería de OAuth:** el flujo se arma con `fetch`, igual que el JWT propio de la US-08. Tras el intercambio de código, la identidad se lee de `https://openidconnect.googleapis.com/v1/userinfo` y de `https://discord.com/api/users/@me`, así no hace falta validar el ID token de Google. El `state`, el `code_verifier` y el registro pendiente de nombre de usuario se guardan en Redis con vencimiento.

### Web

Páginas nuevas: `/ingresar`, `/registro`, `/registro/verificar`, `/registro/usuario` (tras Google o Discord), `/recuperar` y `/cuenta`. El encabezado muestra "Ingresar" o el nombre de usuario con acceso a `/cuenta` y, si es admin, al panel.

### Dependencias nuevas (backend)

- `resend`: envío de emails.
- `@nestjs/schedule`: tarea diaria del borrado (R32).

### Variables de entorno nuevas (las carga el usuario)

`RESEND_API_KEY`, `EMAIL_FROM`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `OAUTH_REDIRECT_BASE_URL`, `WEB_BASE_URL`.

## 4. Tareas (propuesta, a confirmar con la especificación)

| ID | Tarea | Requisitos |
|---|---|---|
| T1 | Migración y entidades: cambios en `users`, `user_identities`, `email_codes` | — |
| T2 | Servicio de email con Resend y modo log en desarrollo | R34-R36 |
| T3 | Registro, verificación, reenvío y login con "Recordarme" | R1-R11, R19-R21 |
| T4 | Contraseña olvidada | R22-R24 |
| T5 | Google y Discord: ingresar, registrarse y vincular | R12-R18, R26 |
| T6 | Cuenta: nombre de usuario, contraseña, métodos, borrado, tarea diaria, reglas admin y comando | R25, R27-R33, R37-R39 |
| T7 | Web: páginas, encabezado y redirección de `/admin/login` | todas las de interfaz |

## 5. Verificación

- Tests de backend por requisito: códigos (vencimiento, un solo uso, 5 intentos, reenvío), respuestas que no revelan emails, reglas del nombre de usuario, OAuth con proveedores simulados, último método, borrado y cancelación.
- Comprobación de que el login de administrador y el panel siguen funcionando.
- `pnpm lint`, `pnpm --filter web exec tsc --noEmit`, `pnpm --filter backend run build`, `pnpm test`.
- Prueba manual con cuentas reales de Google y Discord en local.
- Revisión independiente de seguridad antes del merge: la historia toca autenticación y el esquema de `users`.

## 6. Límites aceptados y pendientes

- **Dominio de Resend:** sin dominio verificado, Resend solo envía al email del dueño de la cuenta. Alcanza para desarrollar y probar; antes de abrir el registro al público hay que comprar y verificar un dominio. Bloquea el despliegue, no la implementación.
- **Idea a futuro, fuera de alcance:** si AstralMeta tiene servidor de Discord propio, leer los roles del jugador en ese servidor (scope `guilds.members.read`) para distinguir miembros, colaboradores, etc. No cambia el modelo de esta historia: se apoya en `user_identities`.

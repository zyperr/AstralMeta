# US-24 Cuentas de jugador — seguimiento ODD

Rama `feat/us-24-cuentas-jugador` desde `desarrollo`. La especificación completa (R1-R39, diseño y tareas) es
`docs/specs/us-24-cuentas-jugador.md`: leela entera antes de cualquier tarea. El usuario hace todos los commits.

## Specs

- S1: Especificación aprobada: `docs/specs/us-24-cuentas-jugador.md`, requisitos R1-R39.
- S2: Registro por email: "El usuario se deberia de poder registar con el email y contraseña, se envia un codigo al correo del usuario si no se utiliza Oauth, donde se verifica si el correo existe y se introduce un codigo de 1 solo uso."
- S3: OAuth: "Para los Oauth estaria bueno poder utilizar tanto google como discord. en cualquiera de los 2 casos habria que investigar bien que datos devuelven para utilizar la menor informacion posible para no comprometer la cuenta en caso de algun leak." Decisiones: "vamos con resend", "vamos con identify email unicamente".
- S4: Admins: "toma en cuenta la recomendacion tuya y es que no pueda ingresar por google o discord." y "se lo asignamos con pnpm admin:usuarios".
- S5: Dominio: "No aun no tengo un dominio para Resend debo hacerlo." (desarrollo con modo log, R35).
- S6: Advertencias elegidas por el usuario (L30): "Protección ante sesión robada, No devolver el cupo si falla el email, Forzar confirmación de Google/Discord al borrar, Errores de uso".

## Tasks

| ID | Tarea | Specs | Ruta | Estado | Evidencia |
|---|---|---|---|---|---|
| T1 | Migración y entidades (`users`, `user_identities`, `email_codes`) | S1 | inline | hecha | migration:check OK en base descartable; build, 914 tests y lint OK; sin commit |
| T2 | Servicio de email con Resend y modo log | S1, S3, S5 | inline | hecha | `backend/src/email/` (12 tests, RED observado); suite 926 OK, tsc 0 errores, lint OK; sin commit |
| T3 | Registro, verificación, reenvío y login con "Recordarme" | S1, S2 | gentle-ai-worker (backstop de contexto) | hecha | `backend/src/registro/`; suite 1047 OK, tsc 0, lint y build OK (verificado por el orquestador); Lua probado contra Redis real; sin commit |
| T4 | Contraseña olvidada | S1 | gentle-ai-worker | hecha | `POST /auth/password/forgot` y `/reset`; suite 1093 OK, tsc 0, lint y build OK (verificado por el orquestador); sin commit |
| T5 | Google y Discord: ingresar, registrarse, vincular | S1, S3 | gentle-ai-worker | hecha (falta prueba manual en navegador) | `backend/src/oauth/`, `web/app/api/auth/oauth/`; backend 1188 y web 1092 tests OK, tsc 0 en ambos, lint y build OK (verificado por el orquestador); sin commit |
| T6 | Cuenta, borrado, tarea diaria, reglas admin y comando | S1, S4 | gentle-ai-worker | hecha | `backend/src/cuenta/`, CLI, migración A-006; backend 1327 y web 1096 tests, tsc 0, lint, build, migration:check; purga probada contra Postgres real (borra solo `user` vencidas, cascada OK); sin commit |
| T7 | Web: páginas, encabezado, redirección de `/admin/login` | S1 | gentle-ai-worker | hecha | Ver L25-L28; commits 15e9f60, 669f29e |
| T8 | Revisión de seguridad independiente antes del merge | S1 | Judgment Day | aprobada; faltan las advertencias (L30) | Ver L29-L31 |
| T9 | Advertencias de los jueces sobre T6 y T7 | S1, S6 | gentle-ai-worker | hecha | Ver L33-L34; commit 8faf24b |

Risk: items 1 (cambio de esquema de `users`), 2 (autenticación), 5 (dependencias `resend`, `@nestjs/schedule`).

## Borrador de migración T1 (no aplicado)

El backend de desarrollo corre las migraciones solo al recargar (`migrationsRun: true`), así que el archivo no se
crea en `backend/src/database/migrations/` hasta que el usuario lo apruebe.

```sql
-- up
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;
ALTER TABLE "users" ADD COLUMN "username" text;
ALTER TABLE "users" ADD COLUMN "username_changed_at" timestamptz;
ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamptz;
ALTER TABLE "users" ADD COLUMN "deletion_scheduled_at" timestamptz;
UPDATE "users" SET "email_verified_at" = "created_at";            -- las cuentas existentes son admins verificados
ALTER TABLE "users" ADD CONSTRAINT "users_username_unique" UNIQUE ("username");
ALTER TABLE "users" ADD CONSTRAINT "users_username_format"
  CHECK (username ~ '^[a-z0-9_-]{3,20}$');                         -- minúsculas por construcción
ALTER TABLE "users" ADD CONSTRAINT "users_username_required"
  CHECK (username IS NOT NULL OR role = 'admin');                  -- solo admins viejos sin nombre (R39)
ALTER TABLE "users" ADD CONSTRAINT "users_admin_password"
  CHECK (role <> 'admin' OR password_hash IS NOT NULL);            -- R37

CREATE TABLE "user_identities" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL,
  "provider" text NOT NULL,
  "provider_user_id" text NOT NULL,
  "email" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "user_identities_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_identities_provider_check" CHECK (provider IN ('google', 'discord')),
  CONSTRAINT "user_identities_email_normalized" CHECK (email <> '' AND email = lower(btrim(email))),
  CONSTRAINT "user_identities_provider_user_unique" UNIQUE ("provider", "provider_user_id"),
  CONSTRAINT "user_identities_user_provider_unique" UNIQUE ("user_id", "provider"),
  CONSTRAINT "user_identities_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);

CREATE TABLE "email_codes" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL,
  "purpose" text NOT NULL,
  "code_hash" text NOT NULL,
  "attempts" integer NOT NULL DEFAULT 0,
  "expires_at" timestamptz NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "email_codes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "email_codes_purpose_check" CHECK (purpose IN ('verify_email', 'reset_password')),
  CONSTRAINT "email_codes_attempts_check" CHECK (attempts BETWEEN 0 AND 5),
  CONSTRAINT "email_codes_user_purpose_unique" UNIQUE ("user_id", "purpose"),   -- un código activo (R4)
  CONSTRAINT "email_codes_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);

-- down: DROP TABLE email_codes; DROP TABLE user_identities; DROP de las 4 restricciones y 4 columnas nuevas;
-- password_hash vuelve a NOT NULL (falla si ya hay cuentas solo-OAuth: se avisa en el mensaje de error).
```

Diferencias con la especificación: `email_codes` no lleva `consumed_at`; un código usado o vencido se borra, y el
único por `(user_id, purpose)` garantiza que haya uno activo.

## Diseño T3 (decidido por el orquestador)

- `backend/src/registro/` es un módulo nuevo (`RegistroModule`, importado en `AppModule`) con un segundo
  `@Controller('auth')`. Registra `TypeOrmModule.forFeature([EmailCode])` (sacarlo de `UsersModule`) e importa
  `UsersModule`, `EmailModule`, `RedisModule` y `AuthModule`. Así `auth.http.spec.ts` (que reemplaza `UsersModule`)
  no necesita el repositorio de códigos.
- `users/utils/username.ts`: `normalizarUsername` (trim + minúsculas) y `motivoUsernameInvalido` (null o el mensaje);
  reservados al menos `admin, api, perfil, cuenta, ingresar, registro, astralmeta`. Tests ya escritos en
  `username.spec.ts`.
- `registro/email-codes.service.ts`: `emitir(userId, purpose)` → código de 6 dígitos con `crypto.randomInt`,
  `upsert` en `(user_id, purpose)` con `attempts: 0` y `expires_at` = ahora + 15 min; hash HMAC-SHA256 con clave
  `JWT_SECRET` sobre `purpose:userId:codigo`. `consumir(userId, purpose, codigo)` → boolean: formato inválido no cuenta
  intento; vencido o con 5 intentos se borra; incorrecto suma 1 con `update` condicionado a `attempts` leído y borra
  al llegar a 5; correcto compara con `timingSafeEqual` y borra con `delete({ id, code_hash })`, éxito solo si
  `affected === 1`. Tests ya escritos en `email-codes.service.spec.ts` (constructor `(repo, config)`).
- `registro/limite-simple.service.ts`: ventanas fijas en Redis vía `RedisService.evaluar` (Lua): `consultar(reglas)`
  devuelve segundos de espera (0 = permitido) y `sumar(reglas)` hace INCR + EXPIRE al crear. Claves con el email en
  hash SHA-256, nunca en claro. Reglas: envío de código por email+propósito 1/60 s y 5/3600 s (R4); registro por IP
  10/3600 s; disponibilidad de username por IP 30/60 s. El límite de envío se consulta antes y se suma solo si el
  email salió (R36). Sin Redis: 503 (`consultarDependencia`).
- Endpoints (públicos): `POST /auth/register {email, password, username}` → 202 `{ mensaje: 'Te enviamos un código' }`
  siempre (R6, R7); `POST /auth/verify-email {email, codigo}` → 200 usuario + cookie de 8 h, o 400
  `'El código es incorrecto o venció. Pedí uno nuevo.'` (también si el email no existe o ya está verificado);
  `POST /auth/verify-email/resend {email}` → 202 siempre igual; `GET /auth/username-available?u=` →
  `{ disponible: boolean, motivo?: string }`. 429 con `Retry-After` y `'Esperá un momento antes de pedir otro código.'`.
  409 `'Ese nombre de usuario ya está en uso'` (los nombres son públicos: no filtra emails).
- `UsersService`: `create` (comando admin) pone `email_verified_at = now()`; `write()` distingue la restricción
  `users_username_unique` (409 de username) de la de email; métodos nuevos para alta pendiente, actualizar pendiente
  (contraseña + username), marcar verificado y consultar username; `findByEmailWithPassword` y `findSessionState`
  suman `username` y `email_verified_at`.
- Login (`AuthService.iniciarSesion(email, password, recordar = false)`): tras comparar la contraseña, cuenta sin
  `email_verified_at` → 403 `{ message: 'Tenés que verificar tu email antes de ingresar.', codigo: 'email_no_verificado' }`
  (R5, solo con contraseña correcta). `recordar` → 30 días (`DURACION_RECORDAR_SEGUNDOS`), salvo `admin`: siempre 8 h
  (R38). `SessionTokenService.firmar(sub, ver, segundos)`. La cookie usa el mismo `maxAge`. `LoginDto.recordar`
  opcional booleano. `UsuarioAutenticado` suma `username`. `AuthModule` exporta `AuthService` para que el
  registro abra sesión tras verificar.

## Diseño T4 (decidido por el orquestador)

- En `RegistroModule` (mismo controlador `auth`), reutilizando `EmailCodesService` (propósito `reset_password`),
  `LimiteSimpleService` (`reglasEnvioCodigo(email, 'reset_password')`, 1/60 s y 5/3600 s) y `EmailService`.
- `POST /auth/password/forgot {email}` → 202 `{ mensaje: 'Si el email tiene una cuenta, te enviamos un código.' }`
  siempre igual (R22). Envía `emailCodigoContrasena` solo si la cuenta existe, está activa, tiene `email_verified_at`
  y no es `admin` (los admins se recuperan con `pnpm admin:usuario`; R37). El límite de envío se consulta siempre y se
  suma también sin cuenta (como el reenvío de T3) y no se suma si Resend falla (R36). 429 con `Retry-After`.
- `POST /auth/password/reset {email, codigo, password}` → valida la contraseña primero (400 con las reglas de
  `PasswordService`, sin gastar intento); código incorrecto, vencido, cuenta inexistente, admin o sin verificar → 400
  `'El código es incorrecto o venció. Pedí uno nuevo.'`; correcto → `UsersService.changePassword` (incrementa
  `token_version`: cierra todas las sesiones, R23; sirve también si no tenía contraseña, R24) y envía
  `emailContrasenaCambiada`. Si ese aviso falla, se registra en el log sin el email y la respuesta sigue siendo 204.
  Responde 204 sin cookie: el usuario inicia sesión de nuevo.
- `rutas.spec.ts`: sumar las dos rutas públicas nuevas.

## Diseño T5 (decidido por el orquestador)

- El navegador nunca habla con la API: todo pasa por el servidor de Next, que vuelve a emitir la cookie
  `access_token` en su origen (`web/app/features/auth/actions/auth.actions.ts`, `parseSessionCookie`, `issuedCookie`).
- URIs de retorno registradas en Google y Discord (local): `http://localhost:4000/api/auth/oauth/google/callback` y
  `http://localhost:4000/api/auth/oauth/discord/callback`, armadas con `NEXT_PUBLIC_SITE_URL`. Son route handlers de
  Next que llaman a la API servidor a servidor (`privateFetch`) con `code` y `state` y reenvían la cookie de sesión.
- `state` y `code_verifier` (PKCE) se guardan en Redis 10 min, de un solo uso (R15), y se atan al navegador con una
  cookie `SameSite=Lax`, `httpOnly`, corta, puesta por Next al iniciar el flujo (evita el login CSRF).
- La cookie de sesión es `SameSite=Strict`: tras volver de Google/Discord (navegación entre sitios) el handler no
  redirige con 302 sino que devuelve una página mínima que navega del lado del cliente, para que la primera página
  ya vea la sesión.
- Backend: módulo nuevo `backend/src/oauth/` (importa `UsersModule`, `RedisModule`, `AuthModule` y lo que haga falta
  de `RegistroModule`, que puede exportar `LimiteSimpleService`). Rutas públicas, llamadas solo por Next:
  - `POST /auth/oauth/:provider/start {modo: 'ingresar'|'vincular'}` → `{ url, vinculo }`. Genera `state`,
    `code_verifier` (PKCE S256) y `vinculo` aleatorios; guarda en Redis `auth:oauth:state:<state>` (600 s) el
    proveedor, el verifier, el hash SHA-256 de `vinculo`, el modo y, si es `vincular`, el `user_id` de la sesión
    (exige sesión válida; sin sesión 401; admin 403, R37). Límite 20/min por IP.
  - `POST /auth/oauth/:provider/callback {code, state, vinculo}` → lee y borra el `state` (un solo uso, R15),
    compara el hash de `vinculo`, cambia el código por token con PKCE, lee la identidad y descarta el token (R18).
    Email no verificado → 400 con `codigo: 'email_no_verificado_proveedor'` (R14). Resultados:
    `{ resultado: 'sesion' }` + cookie de sesión de 8 h (R16; admin → 403 `codigo: 'admin_sin_oauth'`, R37; cuenta
    inactiva → 403); `{ resultado: 'vinculado' }` (R26; ya vinculado a otra cuenta → 409
    `'Ese método ya está vinculado a otra cuenta.'`); sin vínculo y con una cuenta con ese email → 409
    `codigo: 'email_existente'` y el mensaje de R17; sin cuenta → `{ resultado: 'elegir_usuario', pendiente }`
    con el registro pendiente en Redis `auth:oauth:pendiente:<token>` (900 s).
  - `POST /auth/oauth/complete {pendiente, username}` → valida el username (R8, R9), lee y borra el pendiente, crea
    en una transacción el usuario verificado sin contraseña y su `user_identities`, y abre sesión de 8 h.
  - Errores de estado (vencido, ya usado, vínculo distinto) → 400 `codigo: 'oauth_invalido'`.
  - Google: autorización `https://accounts.google.com/o/oauth2/v2/auth` con `scope=openid email`, token
    `https://oauth2.googleapis.com/token`, identidad `https://openidconnect.googleapis.com/v1/userinfo` (`sub`,
    `email`, `email_verified` puede ser booleano o el texto `"true"`). Discord: `https://discord.com/oauth2/authorize`
    con `scope=identify email`, token `https://discord.com/api/oauth2/token`, identidad
    `https://discord.com/api/users/@me` (`id`, `email`, `verified`). `fetch` con tiempo máximo de 10 s; nunca se
    registran tokens ni códigos en el log.
  - `redirect_uri` = `OAUTH_REDIRECT_BASE_URL` + `/api/auth/oauth/<provider>/callback`. Si falta la configuración de
    un proveedor → 503 `'El ingreso con <Google|Discord> no está disponible.'`.
- Web (route handlers, sin páginas: las páginas son T7):
  - `web/app/api/auth/oauth/[provider]/start/route.ts` (GET `?modo=`): llama a `start` (con la sesión si es
    `vincular`), pone la cookie `oauth_vinculo` (`httpOnly`, `SameSite=Lax`, 600 s, `path=/api/auth/oauth`,
    `Secure` en producción) y redirige al proveedor.
  - `web/app/api/auth/oauth/[provider]/callback/route.ts` (GET `?code&state` o `?error`): llama a `callback` con la
    cookie, la borra y responde una página HTML mínima que navega del lado del cliente: `sesion` → `/` (antes emite la
    cookie de sesión con `issuedCookie`); `vinculado` → `/cuenta?vinculado=<provider>`; `elegir_usuario` → pone la
    cookie `oauth_pendiente` (`httpOnly`, `Lax`, 900 s) y va a `/registro/usuario`; error o `?error=` del proveedor
    → `/ingresar?error=<codigo>` (`cancelado` si el usuario canceló).

## Diseño de las advertencias de Judgment Day (decidido por el orquestador)

- W1 (R36 nueva, A-004/B-003): `register`, `verify-email/resend` y `password/forgot` responden su 202 sin esperar a
  Resend. El email se envía en segundo plano (promesa no esperada, siempre con `catch`: nunca un rechazo sin manejar);
  si falla se registra en el log sin email ni código y se devuelve el cupo del límite de envío. Ninguno de los tres
  responde 503 por Resend (sí por Redis o la base caídos). El aviso de contraseña cambiada del reset también va en
  segundo plano. Tests: la respuesta llega aunque el envío no haya terminado (envío que nunca resuelve), un envío
  fallido no deja rechazos sin manejar, se loguea sin datos y devuelve el cupo.
- W2 (A-003/B-004): límite de envío atómico. Script Lua nuevo en `LimiteSimpleService` que, en una sola llamada,
  comprueba todas las reglas y solo si todas pasan hace INCR (+EXPIRE al crear) y devuelve 0; si no, devuelve la espera
  y no suma nada. `liberar(reglas)` hace DECR sin bajar de 0. Se usa para el envío de códigos por email (R4) y el
  registro por IP. Los contadores que suman solo rechazos (intentos de código por IP) pueden seguir con
  consultar + sumar. Test: N reservas en paralelo contra el fake que emula el script dejan pasar exactamente el límite;
  probar el Lua contra Redis real si `pnpm --filter backend test:redis` está disponible.
- W3 (A-005/B-007): una cuenta pendiente (sin `email_verified_at`) no bloquea Google/Discord. En el callback sin
  vínculo, solo una cuenta **verificada** con ese email da 409 `email_existente`; si la cuenta es pendiente se sigue a
  `elegir_usuario`. En `complete`, dentro de la misma transacción, se borra la cuenta pendiente con ese email (y sus
  códigos por cascada) y se crea la nueva. Si en el medio la cuenta quedó verificada → 409 `email_existente` sin crear
  nada.

## Diseño T6 (decidido por el orquestador)

- Módulo nuevo `backend/src/cuenta/` con `@Controller('account')`; todas las rutas exigen sesión (no `@Public`).
- `GET /account` → `{ email, username, tienePassword, metodos: ('google'|'discord')[], usernameCambiableDesde: string|null,
  borradoProgramadoPara: string|null }` (R25).
- `PATCH /account/username {username}` (R10): reglas R8/R9; si `username_changed_at` es de hace menos de 30 días → 400
  `'Podés volver a cambiar el nombre de usuario a partir del <dd/mm/aaaa>.'`; tomado → 409 de siempre. Guarda
  `username_changed_at = now()`. El nombre anterior queda libre.
- Contraseña (R28): `PUT /account/password {actual?, codigo?, nueva}`. Con contraseña exige `actual`; sin contraseña exige
  un `codigo` pedido con `POST /account/password/codigo` (propósito `reset_password`, mismo límite de envío R4, envío en
  segundo plano). Cambia la contraseña (incrementa `token_version`) y vuelve a emitir la cookie de la sesión actual con la
  misma duración, así se cierran solo las demás (R28). Intentos con `actual` incorrecta: 401 genérico y límite de 10 por
  hora por usuario. Aviso `emailContrasenaCambiada` en segundo plano.
- Métodos (R27): `DELETE /account/identities/:provider` y `DELETE /account/password`. Si es el último método → 409
  `'No podés quitar tu único método de acceso.'`. Un admin no puede quitar su contraseña (R37).
- Borrado (R29-R33): `POST /account/delete {username, password?}`. Confirma identidad con `password` si la cuenta tiene
  contraseña; si no, exige una reautenticación con el proveedor de los últimos 10 minutos: nuevo `modo: 'confirmar'` en
  `POST /auth/oauth/:provider/start` (exige sesión; el callback comprueba que la identidad sea del mismo usuario, guarda
  `auth:reauth:<userId>` 600 s en Redis y responde `{ resultado: 'confirmado' }`; el route handler de Next lleva a
  `/cuenta?confirmado=<provider>`). `username` debe coincidir con el de la cuenta. Admin → 403 (R33). Pone
  `deletion_scheduled_at = now()`, incrementa `token_version` (cierra todas las sesiones, borra la cookie) y envía
  `emailBorradoProgramado(now + 14 días)` en segundo plano.
- Gracia (R31): el login (contraseña u OAuth) sigue funcionando; `/auth/me` y la respuesta del login suman
  `borradoProgramadoPara`. `POST /account/delete/cancel` lo limpia. R30 "lo publicado no se muestra" queda para la US-25
  (todavía no hay contenido publicado).
- Tarea diaria (R32): `@nestjs/schedule` (dependencia aprobada en la especificación), cron diario 03:00 que borra
  `users` con `role = 'user'` y `deletion_scheduled_at < now() - interval '14 days'` (identidades y códigos por cascada) y
  registra cuántas borró. La lógica va en un método testeable aparte del decorador.
- Comando admin (R39 y regresión A-006/B-005/B-006): subcomando `usuario --email x --usuario nombre` (reglas R8/R9);
  `crear` exige `--usuario` si el rol es `user` (opcional para `admin`); `rol --rol user` sobre una cuenta sin nombre
  falla con un mensaje claro antes de tocar la base. Actualizar la ayuda del comando y la skill `entorno-local`.
- Migración (A-006): antes de crear `users_username_required`, asignar `'usuario-' || left(replace(id::text,'-',''), 8)`
  a las cuentas no admin sin nombre. La migración ya se aplicó en desarrollo sin filas afectadas y no hay producción, así
  que se edita en el mismo archivo; probar con `migration:check` en una base descartable.
- Detalle de W3: en `POST /auth/oauth/complete`, elegir el mismo nombre que tenía la cuenta pendiente del mismo email no
  da 409 (se libera en la misma transacción).

## Diseño T9 (decidido por el orquestador)

- **A. Cupo de envío (B-002, cambia R36).** Un envío fallido de Resend ya no devuelve el cupo, en ningún flujo: se
  registra en el log como hoy y hay que esperar el minuto. `conCupo` sigue devolviéndolo solo si falla el trabajo previo
  (base caída, 409). Test: con Resend fallando, dos pedidos seguidos de `password/forgot` y de `verify-email/resend`
  responden igual con cuenta, con cuenta pendiente y sin cuenta (202 y 429).
- **B. Límite de contraseña atómico (A-003/B-003).** `comprobarContrasena` reserva el intento con `reservar` antes de
  bcrypt y lo devuelve con `liberar` solo si la contraseña es correcta. Un fallo de la base o de bcrypt no cuenta como
  acierto. Test: 30 pedidos en paralelo comprueban como mucho 10 contraseñas.
- **C. Confirmación reciente de identidad (B-004).** La marca `auth:reauth` pasa a ser por usuario **y sesión** (`jti`)
  y dura 10 minutos: la confirmación del dueño no le sirve a otra sesión abierta de la misma cuenta.
  - `POST /account/confirm {password}` → 204 y pone la marca; usa el límite de B. Cuenta sin contraseña → 400: confirma
    con el proveedor (`modo: 'confirmar'`, que ya existe y pone la misma marca para el `jti` que inició el flujo).
  - Exigen la marca: `start` con `modo: 'vincular'`, `DELETE /account/identities/:provider` y `DELETE /account/password`.
    Sin marca → 403 `codigo: 'reautenticacion_requerida'`, sin cambiar nada. No la gastan.
  - `POST /account/delete` sigue pidiendo la contraseña si la cuenta tiene, o la marca si no.
  - `GET /account` suma `identidadConfirmada: boolean`.
  - Emails nuevos en segundo plano, en texto y HTML como los demás y en voseo: método vinculado, método quitado y
    contraseña quitada; dicen qué cambió y qué hacer si no fuiste vos (cambiar o recuperar la contraseña y revisar los
    métodos en `/cuenta`). Sin ids del proveedor.
  - Web, pestaña "Seguridad": si `identidadConfirmada` es falso, vincular o quitar abre un paso de confirmación (campo de
    contraseña, o botón "Confirmar con Google/Discord" si no tiene). Con contraseña, al confirmar sigue sola la acción
    pedida; con proveedor vuelve a `/cuenta?confirmado=<provider>` y se avisa que ya puede hacer el cambio. Si la API
    responde `reautenticacion_requerida` (venció la marca), vuelve a mostrar el paso.
- **D. Vínculo atado a la sesión (A-002/B-005).** El `state` de `vincular` y `confirmar` guarda `token_version` y `jti`.
  El callback exige que `token_version` siga igual y que el `jti` no esté revocado (lista de `logout`); si no → 400
  `oauth_invalido` sin vincular ni marcar nada.
- **E. Confirmación visible del proveedor (A-004/B-006).** Solo con `modo: 'confirmar'`: Google con
  `prompt=select_account` y Discord con `prompt=consent`. Ingresar y vincular no cambian. No garantiza que el proveedor
  pida la contraseña: Google no lo ofrece.
- **F. Encabezado (B-007).** Al cerrar sesión, también desde `/`, y al cancelar el borrado, el encabezado se actualiza
  enseguida (`SESSION_CHANGED_EVENT`). El logout del panel admin sigue funcionando.
- **G. Registro con proveedor (A-006).** Si `POST /auth/oauth/complete` falla por una dependencia (503), el pendiente
  vuelve a Redis con el tiempo que le quedaba, nunca más, y se puede reintentar.

## Log

- L1 (2026-12-28, pedido original): "Empezemos a planear la historias de usuario, yo diria de empezar por la US-16 asi ya tenemos armado la sesion de los usuarios. vamos a planearla bien antes de comenzar. decime que hay anotado en la US-16"
- L2: Se partió en US-24 (cuentas), US-16 (Enka), US-25 (perfil) y US-15 (OCR); US-22 y US-23 ya estaban usadas.
- L3 (2026-12-28): aprobación: "si estamos en la misma pagina podes comenzar". Rama creada; spec marcada aprobada.
- L4 (2026-12-28): OK a la migración: "si empeza, eso si avisame cuando cuando necesite agregar el Oauth de google y discord, supongo que son variables de entorno. me haces un mini tutorial para yo conseguirlas rapido"
- L5: `.env.example` está bloqueado por la política de seguridad del agente: el usuario agrega las variables nuevas a mano. Aprendido: `git stash` + `pnpm exec` borró `resend` de node_modules; se recuperó con `pnpm install`.
- L6: T3 hecha. Desvíos aceptados: el 429 de disponibilidad reutiliza el texto del login; el 403 de cuenta sin verificar es `{ message, codigo }`; un 409 de registro cuenta para el límite por IP. Pendiente para T6: limpiar nombres de cuentas pendientes no se hace (decisión del usuario: quedan pendientes).
- L7 (2026-12-29): el usuario cargó en su `.env` las credenciales de Resend, Discord y Google. T1-T3 todavía sin commitear; T4 sigue igual (los archivos de T4 caen en el commit 3 propuesto o en uno propio).
- L8: URIs de retorno definidas (ver Diseño T5) a partir de la exploración del flujo de cookies de la web.
- L9 (2026-12-29): prueba manual del usuario con Resend real: "Cmprobado con el curl de que el codigo llega al correo" (R1, R2, R34 en vivo).
- L10: el usuario confirmó en vivo verify-email (200 + cookie, código de un solo uso) y login con recordar (30 días): "si funcionan bien".
- L11: T5 hecha. Pendiente para T7: página `/registro/usuario` que lee `oauth_pendiente` y llama a `POST /auth/oauth/complete`; mensajes para `/ingresar?error=<codigo>`. El usuario pidió separar los commits: "cuando termine si te podes poner la 10 y separar para hacer los commits porfas seria un golazo".
- L12 (2026-12-29): Judgment Day sobre 04c4e83..dfc0ec5. Graves: JD-A-001 (fuerza bruta de códigos en paralelo, corroborado por JD-B-001) y JD-A-002 (robo de cuenta pendiente, JD-B-002 lo vio como WARNING). Decisiones del usuario: "Verificar pide la contraseña (recomendado)"; "No revelar: 202 siempre (recomendado)"; advertencias a corregir: "Límite de envíos atómico, Pendiente no bloquea Google/Discord". Quedan para T6: migración y comando admin (A-006/B-005/B-006). Aceptadas sin cambio: A-007 y A-008. Spec actualizada: R3, R7, R36.
- L13: Ronda 1 de Judgment Day: jd-fix-agent corrigió JD-A-001 y JD-A-002; re-juicio de A y B: ambos `verified`, sin regresiones. Verificación final: backend 1201 tests, tsc 0, lint, build; SQL atómico probado contra Postgres real en base descartable. JUDGMENT: APPROVED para los graves. Advertencias pendientes como trabajo aparte.
- L14: commit ee9c3c8 del usuario con la corrección de Judgment Day. Arranca la tanda de advertencias: "ya podes empezar con la tanda de las advertensias".
- L15: Advertencias W1-W3 hechas (gentle-ai-worker) y verificadas por el orquestador: backend 1227 tests, tsc 0, lint, build; `test:redis` 37/37 contra un Redis descartable (contenedor borrado). Pendiente menor para T6: en `complete`, elegir el mismo username que tenía la cuenta pendiente del mismo email da 409 (se valida antes del borrado).
- L16: commit 3db9437 del usuario con las advertencias. Arranca T6: "ya esta todo commiteado podes arrancar".
- L17: T6 hecha y verificada. Desvíos aceptados: reautenticación faltante → 403 `reautenticacion_requerida`; cookie re-emitida con el mismo vencimiento; casos extra 400/404/409 documentados por el worker; `/account` con `no-store` por middleware. Pendiente para T7: distinguir 401 de contraseña actual incorrecta del 401 de sesión por el mensaje. El cron usa la zona horaria del servidor.
- L18: el usuario pidió adaptar el diseño a la skill `diseno-ui-astralmeta`. Esa skill exige **tuteo** en la UI, mensajes de error y metadata; la spec y el backend de la US-24 usan voseo ("Probá", "Tenés", "Podés", emails "Ya tenés una cuenta"). En T7 se pasan a tuteo todos los textos de la US-24 (backend, emails y web).
- L19: el usuario decidió voseo: "si dejala con el voseo. cambiale la regla a la skill para no tener confusiones en el futuro". Se cambió la sección "Textos de interfaz" de `.agents/skills/diseno-ui-astralmeta/SKILL.md`; L18 queda sin efecto (los textos de la US-24 se mantienen en voseo).
- L20: T7, fase de diseño: `design/cuentas-jugador/` con tres direcciones (1440x1100, marcos móviles de 390 px y escritorio de `/ingresar`): `01-panel-cortado.html` (extiende `AuthCard`), `02-proveedores-primero.html` (Google/Discord arriba, acción fija, `/cuenta` en pestañas) y `03-filas-y-hojas.html` (pasos en acordeón, `/cuenta` en filas con hojas inferiores). Manifiesto `design/cuentas-jugador/design.json`; sistema sincronizado en `design/system.md` y `design/system.html`. Textos en voseo; mensajes de `cancelado` propuestos (la spec no los fija). Falta que el usuario elija una dirección.
- L21: comentario del usuario sobre la 02 (h30f28ur): "Este Se ve muchos mejor aca se nota la segunda iteracion o propuesta hasta ahora este es el que mas me convence". Comentario sobre la 01 (5o53kx9d): "Los elementos estan muy juntos alguien con dedos grandes podria, pulsar coas que no queria pulsar" → regla para T7: 20 px entre elementos, botones de 48 px, acciones secundarias separadas de la principal.
- L22: decisiones sobre la 02: barra de acción fija que pasa al final del formulario con el teclado abierto; "Borrar cuenta" en una zona separada al final de la pestaña "Seguridad"; la fila de navegación se esconde solo en /ingresar, /registro y /recuperar (logo + "Volver"); se suma el token de error `--admin-error` (#ff9d8a) a la paleta general, siempre con ícono y texto.
- L23: handoff de `design/cuentas-jugador/02-proveedores-primero.html` (elegida) para T7; 01 y 03 quedan como alternativas.
- L24 (2026-12-29): el usuario pidió dejar anotado: "y mañana probamos los jueces dejalo anotado por si me olvido porfas". Próxima sesión: T8 = Judgment Day sobre T6 + T7 (y el commit de la corrección de advertencias ya juzgado no se repite), después de verificar y commitear T7.
- L25: T7 implementada (gentle-ai-worker) y verificada por el orquestador: web 1278 y backend 1327 tests, tsc 0 en ambos, lint OK, páginas 200 en :4000, /admin/login 307, sin localStorage/sessionStorage. Falta: prueba manual en navegador (Google/Discord reales), commit y T8 (jueces). Hueco R31: login con proveedor durante la gracia va a "/" (el header avisa).
- L26 (2026-12-29): prueba manual del usuario. Funcionan: código y aviso "ya tenés una cuenta", recuperación, ingreso con "Recordarme", cierre de sesión, borrado programado y cancelación, `/admin/login`. Pedidos: "en registro deberia de aparecer el crear la cuenta con google y discord" y "que la misma contraseña contenga almenos 1 mayuscula, numeros y un caracter especial", con indicador de seguridad → hechos (R1 actualizado, `PasswordRules.tsx`, `PasswordService`). Decidido: no avisar en pantalla que un email está ocupado (R6 sigue igual).
- L27: Google y Discord fallan con `redirect_uri_mismatch`: la app envía `http://localhost:4000/api/auth/oauth/<proveedor>/callback`, falta registrarla en cada consola. Resend solo envía a la dirección del dueño hasta verificar un dominio (S5).
- L28 (2026-12-29): el usuario commiteó y sincronizó (hasta 55d8f48). Prueba manual completa: Google y Discord reales, indicador de contraseña y borrado de cuenta funcionan. T7 cerrada.
- L29: T8, Judgment Day sobre ee9c3c8..55d8f48 (incluye 3db9437: L24 decía que ya estaba juzgado, pero es posterior al juicio de L12-L13). Graves: JD-A-001 (contraseña en la URL si el formulario se envía antes de hidratar) y JD-B-001 (el nombre reservado por el registro delata si un email tiene cuenta). Advertencias: vincular con la sesión ya revocada (A-002/B-005), límite de contraseña no atómico (A-003/B-003), reautenticación de Google sin interacción (A-004/B-006), re-registro con el mismo nombre bloqueado (A-005), `complete` pierde el pendiente si falla la base (A-006), cupo devuelto que delata cuentas (B-002), vincular o quitar métodos sin confirmar (B-004), encabezado desactualizado (B-007).
- L30: decisiones del usuario: corregir los dos graves (formularios por POST; el nombre se reserva recién al verificar el código, lo que también resuelve A-005) y después todas las advertencias en una tanda aparte: "Protección ante sesión robada, No devolver el cupo si falla el email, Forzar confirmación de Google/Discord al borrar, Errores de uso".
- L31 (2026-12-29): ronda 1 de Judgment Day: jd-fix-agent corrigió JD-A-001 y JD-B-001 (árbol ee24ab0 de `backend` y `web`); re-juicio de A y B: ambos `verified`, sin regresiones. Verificación final del orquestador: backend 1350 y web 1299 tests, tsc 0, lint OK. JUDGMENT: APPROVED. R6 y R7 actualizados; A-005 resuelta de paso. Falta: commit del usuario y la tanda de advertencias (L30).
- L32 (2026-12-29): el usuario: "ya esta todo comiteado." Arranca T9.
- L33 (2026-12-29): T9 implementada (gentle-ai-worker) y verificada por gentle-ai-verify: A-E y G `pass`, F `partial` (el refresco del encabezado al cerrar sesión desde `/` solo se puede ver en el navegador), sin defectos que bloqueen. El orquestador corrigió que borrar una cuenta sin contraseña volviera a pedir confirmación si la sesión ya la tenía. Desvío aceptado: "Borrar cuenta" no se abre sola al volver de `?confirmado=`. Aceptado sin cambio: `liberar` puede borrar una ventana recién creada (ganancia de un intento, necesita la contraseña correcta) y el pendiente de G se redondea hasta 1 s.
- L34 (2026-12-29): prueba manual del usuario de T9: encabezado al cerrar sesión desde `/`, vincular con aviso por email, borrar y cancelar funcionan. Encontró un error visible un instante al vincular ("The destination stream closed early"): la confirmación refrescaba `/cuenta` mientras la página navegaba al proveedor. Corregido: `confirmIdentityAction` no refresca si se va a vincular.

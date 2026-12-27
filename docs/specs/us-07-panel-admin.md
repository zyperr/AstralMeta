# US-07: Panel de administración

- **Estado:** aprobada el 2026-12-26 (especificación y diseño visual); en implementación
- **Fecha:** 2026-12-26
- **Depende de:** US-08 (autenticación y roles), ya en `desarrollo`

## 1. Propuesta

**Problema.** Las tier lists, las builds y los resúmenes solo se cargan con peticiones `PUT` escritas a mano. Hoy hay 0 tiers, 0 resúmenes y builds de 1 personaje sobre 94.

**Resultado.** Un panel en `/admin` donde un administrador edita ese contenido y lo ve publicado al guardar, sin redeploy.

**Fuera de alcance:** gestión de usuarios (sigue el comando `pnpm admin:usuario`), historial de cambios, borradores, carga masiva, subida de imágenes, ejecutar los sync y editar datos del juego (nombres, estadísticas, habilidades).

## 2. Especificación

### Criterios de aceptación del backlog

1. Permite editar `priority_tier` de personajes en `OptimalBuild`.
2. Los cambios se reflejan en el frontend sin redeploy.
3. Solo accesible a usuarios autenticados con rol `admin`.

El criterio 1 usa los nombres del TRD. En el proyecto son dos datos: el **tier del personaje** por modo (`character_tiers`, SS a C) y la **prioridad de cada recomendación** (`character_builds`, S/A/B). El panel edita los dos.

### Requisitos

**Acceso**

| ID | Requisito |
|---|---|
| R1 | Toda página de `/admin`, salvo login y denegado, exige sesión de `admin`, verificada en la propia página. |
| R2 | Toda acción de guardado verifica la sesión antes de hacer nada. La API la vuelve a verificar. |
| R3 | Si la sesión vence mientras se edita, guardar muestra un aviso y conserva lo escrito. No redirige. |
| R4 | La API key deja de servir para editar contenido: los tres `PUT` aceptan solo sesión de `admin`. Los `POST …/sync` siguen aceptando la clave. |

**Inicio del panel**

| ID | Requisito |
|---|---|
| R5 | La pantalla "Contenido" muestra, por modo, cuántos personajes tiene la tier list, su parche y su última actualización; y cuántos personajes tienen build y resumen sobre el total. |
| R6 | Permite ir a cada editor y cerrar sesión. |

**Editor de tier list**

| ID | Requisito |
|---|---|
| R7 | Se edita un modo por vez: MoC, Ficción Pura o Sombra Apocalíptica. |
| R8 | Se puede agregar un personaje a un tier, moverlo de tier, subirlo o bajarlo dentro del tier y quitarlo. Los que no están asignados aparecen aparte, con búsqueda por nombre. |
| R9 | Las posiciones se calculan según el orden en pantalla; nadie las escribe a mano. |
| R10 | Vaciar un modo que tenía datos pide confirmación. |

**Editor de personaje**

| ID | Requisito |
|---|---|
| R11 | La lista de personajes está en "Contenido". Permite buscar por nombre y filtrar los que no tienen build o no tienen resumen. Desde un personaje se puede saltar al siguiente que falta. |
| R12 | Build: conos, sets de caverna y ornamentos planetarios, cada uno con prioridad S/A/B, orden y nota opcional de hasta 280 caracteres. |
| R13 | Build: hasta 3 estadísticas principales por ranura (torso, pies, esfera y cuerda), elegidas de las opciones reales de esa ranura. |
| R14 | Resumen: hasta 4 pros y 4 contras de hasta 80 caracteres. |
| R15 | Build y resumen se guardan por separado. Dejar vacío uno que tenía datos lo borra y pide confirmación. |

**Guardado (todos los editores)**

| ID | Requisito |
|---|---|
| R16 | El parche es obligatorio, con formato `3.8`, salvo al vaciar el contenido. La acción se llama "Publicar", porque el cambio se ve al instante. |
| R17 | Tras guardar, la siguiente carga de la página pública muestra el cambio, aunque falte `REVALIDATE_SECRET`. |
| R18 | Si el contenido cambió en la base desde que se abrió el editor, no se sobrescribe: se avisa y se ofrece recargar. |
| R19 | Salir con cambios sin guardar pide confirmación. |
| R20 | Un error no pierde lo escrito y explica qué pasó en español. |
| R21 | El editor nunca omite en silencio un dato que no reconoce: como el guardado reemplaza todo, omitirlo lo borraría. Si no puede representarlo, bloquea el guardado y lo dice. |

**Interfaz**

| ID | Requisito |
|---|---|
| R22 | Usa la identidad visual de la app y funciona desde 300 px de ancho. |
| R23 | Todo se puede hacer con teclado y con el dedo, y los cambios de posición se anuncian a lectores de pantalla. |
| R24 | Sin contenido inventado: ni valores de ejemplo ni sugerencias. |
| R25 | Cada retrato muestra el ícono de su vía y su nombre accesible incluye elemento y vía: hay cinco Trazacaminos y dos Siete de Marzo. |

## 3. Diseño

### Rutas

| Ruta | Contenido |
|---|---|
| `/admin` | "Contenido": estado de las tier lists y lista de personajes con filtros |
| `/admin/tier-list?modo=moc` | Editor de tier list |
| `/admin/personajes/[id]?seccion=build` | Editor de build o de resumen, en pestañas |

### API

No hay tablas ni migraciones nuevas. Los tres `PUT` conservan ruta y cuerpo.

| Cambio | Motivo |
|---|---|
| `GET /admin/content-status` (solo `admin`) | R5 y R11: qué falta cargar, sin pedir 94 detalles |
| `GET /builds/main-stat-options` (público) | R13: hoy las opciones válidas solo aparecen en el texto de un error `400` |
| `GET /admin/characters/:id/builds` (solo `admin`) | R21: la misma build que la lectura pública más `issues: string[]`, los mensajes de las principales guardadas que la lectura omite (ya no son opción de su ranura, no hay reliquias sincronizadas o están guardadas sin builds). Con `issues` no vacía, el editor bloquea la publicación y los muestra |
| Separar los permisos: sync con clave o `admin`; contenido solo `admin` | R4. `rutas.spec.ts` lo comprueba ruta por ruta |
| Mensajes que llegan al panel, a tuteo | Hoy dicen "No podés" y "usá" |

### Recorrido de guardado

```
Editor (Client Component)
  → Server Action: verifica sesión → relee el contenido sin caché y lo compara con el que se abrió
  → PUT a la API con la cookie de sesión → updateTag() → resultado para la pantalla
```

- **Sin caché al editar.** El panel lee siempre con `no-store`; las páginas públicas siguen con su caché de una hora.
- **`updateTag` en la propia acción (R17).** El aviso actual del backend falla en silencio si falta `REVALIDATE_SECRET`. Se mantiene para los sync.
- **Verificación en la acción (R3).** `requireAdmin()` redirige y perdería la edición. Las acciones usan `getAccess()` y devuelven el estado como un error del formulario.
- **Conflictos (R18).** La comparación va en la acción, sin cambiar la API. Queda una ventana de milisegundos entre releer y guardar, aceptada con un solo administrador.
- **Lectura propia (R21).** Los adaptadores públicos omiten lo que no reconocen, así que el panel no los reutiliza para leer.

### Diseño visual

Aprobado sobre un prototipo navegable. Lo que define:

- **Encabezado propio** en `/admin` (Contenido, Tier list, Cerrar sesión) en lugar del menú, el buscador y la barra inferior públicos.
- **Contenido:** una barra por modo con la proporción de cada tier y la grilla de retratos. El retrato va en gris hasta que el personaje tiene build o resumen, con las marcas B y R y una leyenda que las explica.
- **Tier list:** la grilla de la web, editable, con el panel "Sin asignar" al costado. En pantallas angostas son dos vistas.
- **Barra inferior fija:** estado, parche, Descartar y Publicar. Ahí aparecen también los errores y las opciones para mover el personaje elegido.
- **Personaje:** pestañas Build y Resumen, y un selector con búsqueda para conos (filtrados por la vía del personaje, con opción de ver todos), sets y ornamentos.

### Mover personajes con botones, no arrastrando

Se elige un tier de destino y cada toque en "Sin asignar" agrega un personaje al final. Al tocar uno ya ubicado, la barra inferior permite cambiarlo de tier, adelantarlo, atrasarlo o quitarlo. Arrastrar es cómodo con mouse, pero necesita una dependencia o mucho código propio, y falla en móvil y con teclado (R23). Se puede sumar después sobre la misma lógica.

### Código en la web

`web/app/features/admin/` con `actions`, `components`, `interfaces`, `services` y `utils`. La lógica de edición (mover, ordenar, validar, armar el cuerpo) son funciones puras con tests. Sin dependencias nuevas.

## 4. Tareas

| ID | Tarea | Requisitos | Depende de |
|---|---|---|---|
| T1 ✅ | Backend: estado del contenido, opciones de estadísticas, permisos de la API key y mensajes | R4, R5, R11, R13 | — |
| T2 ✅ | Web: estructura y encabezado del panel, Contenido con la lista de personajes, lectura sin caché, base de guardado y aviso de cambios sin guardar | R1–R3, R5, R6, R11, R16–R20 | T1 |
| T3 ✅ | Editor de tier list | R7–R10, R21 | T2 |
| T4 ✅ | Pantalla de personaje y editor de resumen | R11, R14, R15 | T2 |
| T5 | Editor de builds | R12, R13, R15, R21 | T4 |
| T6 | Documentación e integración completa | todos | T3, T5 |

R22 a R25 valen para T2 a T5. T3 y T4 pueden ir en paralelo.

**Aparte, en su propio commit:** limitar el puerto de PostgreSQL a `127.0.0.1` en `docker-compose.yml`, como ya está Redis.

## 5. Verificación

- `pnpm lint`, `pnpm test`, `tsc` de la web y build de ambos proyectos.
- **Permisos:** cada `PUT` sin sesión (`401`), con rol `user` (`403`), con API key (`401`) y con `admin` (`200`); los sync siguen aceptando la clave.
- **Publicación:** guardar y ver el cambio en `/tier-list` y en el perfil, con build de producción y sin `REVALIDATE_SECRET`.
- **Sesión vencida, API caída y conflicto entre dos pestañas:** nada escrito se pierde ni se pisa.
- **Pantallas:** capturas a 300, 360, 640, 830 y 1280 px, y recorrido completo con teclado.
- Las pruebas usan una base descartable, nunca la de desarrollo.

## 6. Límites aceptados

- No queda registro de quién cambió qué.
- Si un cono o set guardado desaparece de la base tras un sync, la API ya lo omite al leer y el siguiente guardado lo elimina.

## Pendiente: editor de builds (T5)

En pausa desde el 2026-12-26: la iteración actual termina con T3 y T4. T5 y T6 quedan para la próxima.

**Resuelto en el backend (R21), 2026-12-27:** `GET /admin/characters/:id/builds` devuelve `issues` (ver §3). Los conos y sets que desaparecen tras un sync siguen como límite aceptado (§6).

Problema original: al leer un personaje, la API omite las estadísticas principales guardadas que ya no están entre las opciones de su ranura, y las omite todas si no hay reliquias sincronizadas. El editor no puede detectarlo y, como el `PUT` reemplaza todo, publicar las borraría sin aviso. La API debe informar al panel qué datos guardados no son válidos, para que el editor bloquee la publicación y lo diga.

Al retomar:

1. ~~Corregir la lectura en el backend, con tests.~~ Hecho.
2. Construir el editor en la sección "Build" de `/admin/personajes/[id]`, sobre la base de publicación existente, leyendo de `GET /admin/characters/:id/builds`.
3. Completar T6 (documentación y prueba integral) y pasar el jurado final sobre toda la US-07.

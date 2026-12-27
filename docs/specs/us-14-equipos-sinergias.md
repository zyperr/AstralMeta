# US-14: Equipos y sinergias en la Memoria del Caos

- **Estado:** aprobada y terminada el 2026-12-27
- **Fecha:** 2026-12-27
- **Fuente:** [MocDataProcessed](https://huggingface.co/datasets/LvlUrArti/MocDataProcessed), de LvlUrArti (licencia MIT, pide que se lo cite)

## 1. Propuesta

**Problema.** La ficha dice cómo equipar a un personaje, pero no con quién jugarlo.

**Resultado.** Cada ficha muestra los equipos más usados con ese personaje, sus mejores compañeros y la velocidad con la que se lo juega. Los datos son reales, llevan fecha y se actualizan con un sync.

**Cambia respecto del backlog.** La historia pide "winrate", pero ninguna fuente lo publica. En su lugar se muestran el uso y las rondas promedio.

**Fuera de alcance:** Pura Ficción, Sombra Apocalíptica, historial de fases, página general de equipos, notas escritas a mano y perfiles por UID (Enka).

## 2. Los datos

| Dato | Qué significa |
|---|---|
| **Uso** | Porcentaje de todos los jugadores de la muestra que usó ese equipo dentro del grupo elegido. |
| **Rondas promedio** | Rondas que tardó en completar. **Menos es mejor.** |
| **Sinergia** | De los equipos del personaje, en qué porcentaje aparece el compañero, y qué rondas logran juntos. |

**Los grupos no describen al personaje ni solo al equipo que se muestra.** En la Memoria del Caos cada jugador usa tres equipos por piso (12-1, 12-2 y 12-3). La fuente clasifica cada equipo con sus eidolones y los de **otro** de esos equipos (`check_whale` con `CONS_LIMIT = 2`, más `get_side_comp`). Un equipo sin eidolones figura en E1–E2 si los tenía el otro. Además, los nombres de la fuente engañan:

| Campo de la fuente | Contenido real | Nombre en la web |
|---|---|---|
| sin sufijo | Ningún 5★ limitado de este equipo ni del otro tiene eidolones | Sin eidolones |
| `_c1` / `_e1` | Alguno de este equipo o del otro tiene E1 o E2, y ninguno más | E1–E2 |
| `_c6` / `_e6` | Alguno de este equipo o del otro tiene E3 o más | E3–E6 |

**Última recolección disponible (4.7.1):** 18/11/2026, 14.242 jugadores, fase "Survival of the Fittest" (2/11 al 14/12/2026). Esa fase ya terminó: la fuente publica con atraso.

**Cobertura:** 39 de los 94 personajes tienen datos en "Sin eidolones", otros 16 solo en los grupos con eidolones y 39 no tienen ninguno. Estos últimos casi no se usan en la Memoria del Caos y ven un aviso, no una lista vacía.

## 3. Requisitos

### Importación

| ID | Requisito |
|---|---|
| R1 | `POST /team-stats/sync` importa la recolección más nueva que publique la fuente. Admite la API key, como los demás sync, y se suma a `pnpm sync` como último paso, para que una falla de la fuente no frene a los demás. Nunca reemplaza una recolección por otra más vieja. |
| R2 | Los personajes se emparejan por el ID que publica la fuente, no por el nombre. Si uno no existe en la base, se omite todo el equipo y queda un aviso en el log. |
| R3 | El valor 99,99 en rondas significa "sin dato": se guarda como `null`. |
| R4 | Solo se guardan equipos y compañeros con al menos 10 jugadores o usos en su grupo. En equipos se calcula con el uso y la muestra. |
| R5 | El reemplazo es una sola transacción, y dos sync a la vez se ejecutan uno detrás del otro. Si falla una descarga, un archivo no tiene la forma esperada o hay muy pocos datos (menos de 150 equipos, 400 compañeros o 30 promedios, o un grupo vacío), responde 502 y los datos anteriores quedan intactos. |
| R6 | Al terminar, invalida la caché de la web. |

### API

| ID | Requisito |
|---|---|
| R7 | `GET /characters/:id/teams` (público) devuelve, por grupo, hasta 5 equipos y 8 compañeros, más la velocidad y los datos de la recolección. |
| R8 | Los equipos se ordenan por uso y, a igual uso, por menos rondas. Los compañeros, por porcentaje de aparición. |
| R9 | Sin datos del personaje responde 200 con listas vacías. Si el personaje no existe, 404. |
| R10 | Responde en menos de 150 ms (TRD). |

### Web

| ID | Requisito |
|---|---|
| R11 | La ficha suma la sección "Equipos y sinergias" después de "Estadísticas". |
| R12 | Un selector cambia entre Sin eidolones, E1–E2 y E3–E6. Empieza en Sin eidolones; si ahí no hay datos, en el primer grupo que tenga. Explica que cuentan los eidolones de ese equipo y de otro del mismo piso. |
| R13 | Cada equipo muestra sus 4 personajes (con enlace a su ficha), el uso y las rondas promedio, con la aclaración "menos es mejor". |
| R14 | Cada compañero muestra su porcentaje, las rondas juntos y en cuántos usos se basa. |
| R15 | "Velocidad habitual" y "Recuperación de energía habitual" son lo habitual entre los jugadores. La energía se muestra con signo, porque la fuente da lo que se suma a la base de 100%. No se presentan como un requisito: la fuente no dice cuánto hace falta. |
| R16 | Siempre se ven la fase, la fecha de recolección, la cantidad de jugadores y el crédito con enlace a LvlUrArti. |
| R17 | Si la fase ya terminó, lo dice: "Datos de una fase anterior". |
| R18 | Sin datos: "No hay suficientes partidas de este personaje en la Memoria del Caos". |
| R19 | Si la API falla, la ficha se ve igual, sin esta sección. |
| R20 | Funciona desde 300 px, con teclado y con lector de pantalla. |

## 4. Diseño

```
Equipos y sinergias
Survival of the Fittest · datos del 18/11/2026 · 14.242 jugadores
Datos de una fase anterior.

Eidolones del jugador: [Sin eidolones] [E1–E2] [E3–E6]

Equipos más usados                          Uso     Rondas (menos es mejor)
[Castorice] [Larganoche] [Cirene] [Hyacine] 1,91%   10,78

Mejores compañeros
[Hyacine]  en el 100% de sus equipos · 10,7 rondas · 341 usos

Velocidad habitual · Recuperación de energía habitual
Datos de LvlUrArti (MocStats)
```

### Base de datos: cuatro tablas nuevas

Ninguna tabla existente cambia. Solo se guarda la última recolección.

| Tabla | Contenido |
|---|---|
| `team_stat_snapshots` | Una fila: recolección, nombre y fechas de la fase, fecha de recolección, jugadores |
| `team_usages` | Grupo, los 4 personajes (con clave foránea), uso y rondas |
| `character_partners` | Personaje, compañero, grupo, porcentaje, rondas y usos |
| `character_play_stats` | Personaje, velocidad y recuperación de energía |

Si se borra un personaje, se borran sus filas en cascada. La migración se puede revertir: solo quita estas tablas.

### Código

- **Backend:** módulo `teamStats/`, con los lectores de la fuente como funciones puras y con tests.
- **Descargas:** tres archivos de la recolección (equipos, dúos y promedios) desde Hugging Face, y dos de GitHub con los ID de personajes y las fechas de las fases.
- **Personajes con varios roles:** la fuente trae una fila por rol y otra con el total (`ALL`); se usa el total.
- **Web:** `features/characters/`, con su propio pedido y etiqueta de caché, para que un fallo no afecte a la ficha.

### Contrato de `GET /characters/:id/teams`

```json
{
  "snapshot": {
    "version": "4.7.1",
    "phase_name": "Survival of the Fittest",
    "phase_start": "2026-11-02",
    "phase_end": "2026-12-14",
    "collected_at": "2026-11-18",
    "players": 14242
  },
  "play_stats": { "speed": 145.67, "energy_regen": 24.4 },
  "groups": [
    {
      "group": "E0",
      "teams": [
        { "usage": 1.91, "avg_rounds": 10.78, "characters": [
          { "id": 1407, "name": "Castorice", "rarity": 5, "path": "Memory", "element": "Quantum", "icon": "https://..." }
        ] }
      ],
      "partners": [
        { "rate": 100, "avg_rounds": 10.7, "uses": 341, "character": { "id": 1409, "name": "Hyacine", "rarity": 5, "path": "Memory", "element": "Wind", "icon": "https://..." } }
      ]
    }
  ]
}
```

- `groups` trae siempre los tres, en el orden `E0`, `E1_E2`, `E3_E6`, con listas vacías si no hay datos.
- `snapshot` es `null` si nunca se importó, y la web oculta la sección. Los tres campos `phase_*` son `null` si la fuente no informa la fase. `play_stats` es `null` si no hay promedio; cada campo puede ser `null`.
- `avg_rounds` puede ser `null`. Las fechas son `AAAA-MM-DD`. `usage`, `rate` y `energy_regen` son porcentajes ya multiplicados (1.91 = 1,91%).
- Cada equipo trae sus 4 personajes en el orden de la fuente. `path`, `element` e `icon` van igual que en `GET /characters`.
- La etiqueta de caché es `team-stats`.

### Riesgos

- **La fuente es de una sola persona.** Si cambia el formato o deja de publicar, el sync falla con un mensaje claro y la web sigue mostrando lo último, con su fecha.
- **La muestra no representa a todos.** Son jugadores con perfil público o que enviaron sus datos. Por eso se muestra cuántos son.

## 5. Tareas

| ID | Tarea | Requisitos | Depende de |
|---|---|---|---|
| T1 ✅ | Lectores de la fuente, con tests sobre datos reales recortados | R2–R4 | — |
| T2 ✅ | Tablas, migración y sync | R1, R5, R6 | T1 |
| T3 ✅ | `GET /characters/:id/teams` | R7–R10 | T2 |
| T4 ✅ | Sección en la ficha | R11–R20 | T3 |
| T5 ✅ | Documentación, revisión independiente y cierre | todos | T4 |

## 6. Verificación

- **Importación:** el sync real contra la base local, comparando los totales guardados con los de la fuente. Una segunda corrida deja lo mismo.
- **Fallos:** archivo faltante, formato distinto y personaje desconocido, comprobando que la base no cambia.
- **Migración:** aplicar y revertir en una base descartable, nunca en la de desarrollo.
- **Navegador:** un personaje muy usado, uno sin datos en "Sin eidolones" y uno sin ningún dato, a 300, 768 y 1280 px.
- `pnpm test`, tipos y `pnpm lint`.

## 7. Cierre

- **Sync real (2026-12-27):** 432 equipos, 1465 compañeros y 63 promedios. Cantidades y sumas por grupo iguales a las de la fuente.
- **API:** las 94 rutas respondieron con mediana de 5 ms y máximo de 20 ms.
- **Revisión independiente:** 26 fallos simulados de la fuente sin tocar los datos, tres sync simultáneos y migración ida y vuelta. De ahí salió el mínimo de filas de R5.
- **Navegador:** Castorice, Robin y Asta a 300, 768 y 1280 px, con teclado.

**Pendiente menor:** si se borra un personaje justo durante el sync, responde 500 en vez de 502. La transacción se revierte y los datos anteriores quedan.

### Jueces (2026-12-27)

Dos jueces revisaron `56f4f2b..52e1058`. Corregido: la explicación de los grupos de eidolones (grave), la energía sin su base, el lugar de `team-stats` en el sync, la vuelta a una recolección más vieja, los grupos vacíos y el cambio de formato de `energy_regen`.

Pendientes menores:

- 10 personajes tienen velocidad pero ningún equipo, y la ficha no la muestra.
- En distribuciones muy desparejas la fuente publica la mediana y no el promedio.
- A 300 px los nombres largos se cortan en los equipos.

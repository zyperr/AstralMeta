---
name: diseno-ui-astralmeta
description: Sistema visual de AstralMeta — identidad única para toda la app con paleta oscura void/hull/ivory/brass, colores por elemento y vía, tipografía Sora/Instrument Sans/mono, esquinas cortadas, componentes de filtro compartidos, componentes clave (tarjeta de personaje, tier grid, buscador Ctrl+K, bottom navigation) y layout mobile-first. Úsala siempre que se diseñe, maquete o estilice cualquier pantalla o componente de web/, se elijan colores o fuentes, se cree un filtro de catálogo o se revise accesibilidad, aunque el pedido solo diga "que quede lindo".
---

# Diseño UI de AstralMeta

Combina con `frontend-design` (dirección estética) y `web-design-guidelines` (auditoría al terminar).
Si alguna contradice esta skill en colores, tipografía o componentes, manda esta: es la identidad del proyecto.

Objetivo: que el jugador encuentre una build óptima en ~15 segundos. Alta densidad de datos
sin muros de texto; escaneo rápido primero, profundidad después. Oscuro por defecto, mobile-first.

## Paleta (el color es semántico, no decorativo)

La identidad nació en el catálogo de conos de luz y hoy es la de **toda la app**. Sustituye al brief original
(slate-900 / slate-800 / sky-400 / Inter); ya no hay excepciones por feature. Los tokens viven en
`web/app/globals.css` (`@theme`): úsalos por nombre (`bg-void`, `text-ivory`, `border-line`), no repitas hex.

| Token | Hex | Uso |
|---|---|---|
| `void` | `#0a0c1a` | Fondo base |
| `hull` | `#11152b` | Tarjetas, paneles |
| `hull-2` | `#181d3b` | Superficies elevadas, tooltips |
| `ivory` | `#f3eddc` | Texto principal; estado activo de chips |
| `soft` | `#d9d6e6` | Texto de cuerpo largo |
| `mute` | `#9ca2c0` | Texto secundario |
| `faint` | `#858ba8` | Opciones sin resultados (5.8:1 sobre void, cumple AA) |
| `brass` | `#e8d2a0` | Acento: foco, enlaces, líneas, valores destacados |
| `gold` / `amethyst` / `azure` | `#f6c453` / `#ab86f2` / `#6fa9f4` | Rareza 5★ / 4★ / 3★ |
| `line` / `line-strong` | `rgb(226 208 160 / .2)` / `/.46` | Bordes |

- **Acento**: `brass` (ya no sky-400). Foco visible siempre con `FOCUS_RING` de `web/app/core/utils/ui.ts`
  (outline brass); no lo reemplaces por `outline-none` suelto.
- **Elementos del juego**: cada uno con su variable `--color-el-*` en `@theme`, mismo color en toda la app (US-10).
  `ELEMENTS` en `core/utils/game.meta.ts` los expone por id. Úsalos, no repitas hex.
- **Multiplicadores de habilidad** (variables críticas en textos): van en `brass` con `font-display` semibold,
  como ya hace `GameText`/`FlashValue`. Reemplaza al orange-400 del brief, que chocaba con `brass`/`gold`
  y con Fuego (`#f26b4f`). Lo confirmó el usuario el 2026-12-16. No uses naranja ni crees otro token para esto.
- Contraste mínimo WCAG AA en texto. No transmitas información solo con color (suma ícono o texto).
  Los estados atenuados no pueden depender solo de la opacidad: usa `faint` (ver filtros).
- **Código antiguo**: si lees nombres previos, el mapeo es `lc-void→void`, `lc-hull→hull`, `lc-hull-2→hull-2`,
  `lc-ivory→ivory`, `lc-text→soft`, `lc-mute→mute`, `lc-brass→brass`, `lc-gold→gold`, `lc-amethyst→amethyst`,
  `lc-azure→azure`, `lc-line→line`, `lc-line-strong→line-strong`, `font-lc-display→font-display`,
  `font-lc-body→font-body`, `.lc-sky→.sky-orbits`, `.lc-chamfer→.chamfer` (`--lc-cut→--cut`),
  `.lc-slant→.slant`, `.lc-select-arrow→.select-arrow`, `lc-pop→pop-in`, keyframes `lc-rise→rise`, `lc-fade→fade`.
  Los valores del juego (habilidades, conos, eidolones) se pintan con `GameText`/`FlashValue`
  (`core/components/`); el destello es `.flash-value` en `globals.css`.

## Tipografía

| Nivel | Fuente | Tamaño |
|---|---|---|
| H1 (título de página o nombre del personaje) | Sora Bold (`font-display`) | 36–48 px |
| H2 (secciones) | Sora SemiBold (`font-display`) | 24–30 px |
| H3 (habilidades, bonus 2 piezas) | Instrument Sans SemiBold (`font-body`) | 18–20 px |
| Cuerpo | Instrument Sans Regular (`font-body`) | 16 px, line-height 1.6 |
| Datos numéricos (`HP: 1125`, conteos, fórmulas) | Monospace Medium (`font-mono`) | 14 px |

Sora también va en cifras destacadas. Las fuentes se cargan **una sola vez** en `web/app/layout.tsx` con
`next/font` (variables `--font-sora` y `--font-instrument`); las páginas no cargan fuentes. Geist e Inter ya no se usan.

## Lenguaje visual

- Esquinas cortadas (`.chamfer`, variable `--cut`) en tarjetas y paneles.
- Etiquetas inclinadas (`.slant`) para badges como "Parche X.X".
- Fondo de órbitas (`.sky-orbits`) en cabeceras de página.
- Línea de latón con rombo bajo el título (la resuelve `PageHeader`).
- Rombos para las vías (`PathGlyph`, `PathRail`).
- Breakpoint `menu` (75rem) para el layout de escritorio con columna lateral.

## Código común (`web/app/core/`)

Una feature nunca importa de otra: lo que comparten va a `core/`.

- `core/utils/game.meta.ts`: `PathId`, `PATHS`, `PATH_ORDER`, `PATH_FROM_API`, `ElementId`, `ELEMENTS`,
  `ELEMENT_ORDER`, `ELEMENT_FROM_API`, `Rarity`, `RARITY_STYLE`.
- `core/utils/ui.ts` (`FOCUS_RING`), `core/utils/facets.ts` (conteos por faceta, normalize).
- `core/components/`: `PathGlyph`, `Stars`.
- `core/hooks/`: `useUrlFilters` (filtros en la URL con `history.replaceState`), `useScrollDirection`
  (dirección del scroll, sin setState por evento), `useScrollToResults` (lleva el scroll al inicio de los resultados).
- `core/components/filters/`: `Chip`, `ChipRow`, `PathRail` (columna de rombos en escritorio, píldoras deslizables
  en móvil), `ElementChips`, `RarityChips` (recibe las rarezas disponibles), `SearchInput`, `SortSelect`,
  `PageHeader`, `ResultsBar`, `EmptyState`, `StickyFilterBar` (barra fija que contiene las filas de filtros).

Revisa `core/` antes de crear un componente; si un patrón aparece en dos features, muévelo ahí en vez de duplicarlo.

## Patrón de catálogo (todas las páginas de catálogo)

Referencia: `features/light-cones/components/LightConeBrowser.tsx`.

- Filtro de vía con `PathRail` a la izquierda; elemento y rareza como chips.
- Los filtros de catálogo van en la barra fija compartida (`StickyFilterBar`): sticky arriba; en móvil incluye las
  píldoras de vía y se esconde al bajar y reaparece al subir; al cambiar un filtro el scroll vuelve al inicio de los resultados.
- Cada opción muestra su **conteo**, que reacciona a los demás filtros (facetas).
- Opciones sin resultados atenuadas con `data-empty`: texto `faint`, borde punteado, nunca solo opacidad.
- Filtros en la URL: `parseFilters` / `filtersToSearch` / `DEFAULT_FILTERS` en el adaptador de la feature,
  params `q`, `via`, `elemento`, `rareza`, `orden`…
- "Restablecer filtros" conserva el orden.
- Diseña los estados: carga (esqueleto), vacío (`EmptyState`), error y 404, no solo el camino feliz.

## Textos de interfaz

Español rioplatense con **voseo** ("Filtrá", "Probá", "Quitá", "Compará", "Tenés", "Podés"), nunca tuteo
("Filtra", "Prueba", "Tienes"). Aplica a la UI, los mensajes de error de la API, los emails y la metadata.
Lo decidió el usuario el 2026-12-29 (US-24). Los textos anteriores que todavía estén en tuteo
(por ejemplo los del login de la US-08 o los filtros de catálogo) se pasan a voseo cuando se toque ese código.

## Componentes clave

- **Tarjeta de personaje**: retrato/ícono, nombre, indicador de parche ("Actualizado: Parche X.X" como `.slant`);
  hover con brillo sutil del color del elemento.
- **Tier grid**: filas compactas; columnas Rango, Ícono/Nombre, MoC, PF, AS; dentro de cada tier ordenado
  por winrate; ordenar/filtrar en el cliente sin recarga. Sin winrate real en la API, no lo inventes.
- **Perfil de personaje** (`app/characters/[id]/page.tsx`):
  - Móvil (< `md`): "Volver"; foto chica a la izquierda y, a la derecha, nombre (con selector de género), elemento,
    vía, estrellas y energía; luego la tarjeta Resumen, la descripción y "Build recomendada".
  - Escritorio (`md`+): foto a la izquierda; a la derecha nombre, descripción, datos y Resumen; debajo,
    "Build recomendada".
  - **Resumen**: UN cono, UN set (×4) y UN ornamento (×2) principales; pros y contras en dos columnas con signo
    además de color; "Actualizado: Parche X.X" con el parche más reciente entre la build y los pros/contras.
    No se muestra si no hay nada. Con textos largos o pantallas bajas puede pasar de la primera pantalla (aceptado).
  - Después, en este orden: Estadísticas base, Habilidades (pestañas), Eidolones y Materiales.
- **Buscador global**: modal centrado con Ctrl+K, typeahead con íconos de personajes, conos y reliquias,
  resultados < 200 ms y estado vacío diseñado (US-01).
- **Bottom navigation** fija en móvil: Directorio, Tier List, Calculadora, Buscador (US-09).
- Componentes atómicos y reutilizables: estrellas, glifo de vía, chips y demás viven en `core/`.

# Sistema de diseño de AstralMeta (sincronizado)

Capturado en modo solo lectura desde el código de la web. Cada entrada nombra su fuente. Solo se registran valores
que aparecen en las fuentes; lo que las fuentes no declaran se dice explícitamente.

Fuentes leídas:

- `web/app/globals.css` (`@theme static`, `@theme inline`, clases y keyframes globales)
- `web/app/features/admin/styles/panel.css` (`:root`)
- `web/app/layout.tsx` (fuentes con `next/font`)
- Reglas de componentes: `web/app/core/utils/ui.ts`, `web/app/features/auth/utils/auth.utils.ts`,
  `web/app/features/auth/components/AuthCard.tsx`, `web/app/core/components/filters/PageHeader.tsx`,
  `web/app/core/components/SiteHeader.tsx`

## Reglas de uso (fuente: `.agents/skills/diseno-ui-astralmeta/SKILL.md`)

Los valores viven en `web/app/globals.css` (`@theme`); las reglas de uso son de la skill del proyecto, que manda
sobre cualquier otra guía en colores, tipografía y componentes.

- Paleta oscura única para toda la app; el color es semántico, no decorativo. `brass` es el acento y el anillo de
  foco. `gold`, `amethyst` y `azure` son rarezas (5★/4★/3★), no acentos de interfaz.
- Contraste mínimo WCAG AA; nunca transmitir información solo con color (sumar ícono o texto); los estados atenuados
  usan `faint`, no solo opacidad.
- Tipografía: H1 Sora Bold 36–48 px; H2 Sora SemiBold 24–30 px; H3 Instrument Sans SemiBold 18–20 px; cuerpo
  Instrument Sans 16 px, line-height 1.6; datos numéricos en mono Medium 14 px.
- Lenguaje visual: esquinas cortadas (`.chamfer`, `--cut`), etiquetas inclinadas (`.slant`), fondo de órbitas
  (`.sky-orbits`) en cabeceras, línea de latón con rombo bajo el título, layout mobile-first.
- Textos de interfaz en español rioplatense con **voseo** ("Filtrá", "Probá", "Tenés", "Podés"), nunca tuteo.
  Aplica a la UI, los mensajes de error de la API, los emails y la metadata.
- Artboards: los estados de error usan solo tokens de esta paleta. Se distinguen del aviso neutro por forma y
  texto (borde `ivory` de 2 px, glifo de alerta y la palabra del problema), no por un color nuevo. `--admin-error`
  (abajo) es del panel admin y queda fuera de los artboards de jugador.

## Colores — paleta

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--color-void` | `#0a0c1a` | Fondo base | `web/app/globals.css` |
| `--color-hull` | `#11152b` | Tarjetas, paneles | `web/app/globals.css` |
| `--color-hull-2` | `#181d3b` | Superficies elevadas, avisos, tooltips | `web/app/globals.css` |
| `--color-ivory` | `#f3eddc` | Texto principal; hover del botón primario | `web/app/globals.css` |
| `--color-soft` | `#d9d6e6` | Texto de cuerpo largo y etiquetas de campos | `web/app/globals.css` |
| `--color-mute` | `#9ca2c0` | Texto secundario | `web/app/globals.css` |
| `--color-faint` | `#858ba8` | Texto atenuado (5.8:1 sobre void, 4.9:1 sobre hull-2) | `web/app/globals.css` |
| `--color-brass` | `#e8d2a0` | Acento: foco, enlaces, líneas, botón primario | `web/app/globals.css` |
| `--color-gold` | `#f6c453` | Rareza 5★ (no usar como acento de UI) | `web/app/globals.css` |
| `--color-amethyst` | `#ab86f2` | Rareza 4★ | `web/app/globals.css` |
| `--color-azure` | `#6fa9f4` | Rareza 3★ | `web/app/globals.css` |
| `--color-line` | `rgb(226 208 160 / 0.2)` | Bordes y separadores | `web/app/globals.css` |
| `--color-line-strong` | `rgb(226 208 160 / 0.46)` | Bordes de campos y botones secundarios | `web/app/globals.css` |

## Colores — elementos del juego

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--color-el-physical` | `#c9ced8` | Elemento Físico | `web/app/globals.css` |
| `--color-el-fire` | `#f26b4f` | Elemento Fuego | `web/app/globals.css` |
| `--color-el-ice` | `#5ec8f2` | Elemento Hielo | `web/app/globals.css` |
| `--color-el-thunder` | `#a855f7` | Elemento Rayo | `web/app/globals.css` |
| `--color-el-wind` | `#3fd69a` | Elemento Viento | `web/app/globals.css` |
| `--color-el-quantum` | `#8b7ff5` | Elemento Cuántico | `web/app/globals.css` |
| `--color-el-imaginary` | `#f3d35c` | Elemento Imaginario | `web/app/globals.css` |

## Colores — estado

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--admin-error` | `#ff9d8a` | Color de error (hoy solo del panel admin): borde izquierdo de alertas, íconos y contadores excedidos | `web/app/features/admin/styles/panel.css` |

No hay token de éxito ni de advertencia en las fuentes. Los avisos neutros usan `ALERT_CLASS`
(`border-l-2 border-brass bg-hull-2`, `web/app/features/auth/utils/auth.utils.ts`).

Valores de color sueltos (no son tokens) en `.sky-orbits`, `web/app/globals.css`: `rgba(110, 84, 230, 0.36)`,
`rgba(52, 86, 170, 0.26)` (resplandores) y `rgba(226, 208, 160, 0.1)` (anillos). Barrido del esqueleto:
`rgb(255 255 255 / 0.07)`. Destello `.flash-value`: `#fff` → `var(--color-brass)`.

## Tipografía

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--font-display` | `var(--font-sora), "Segoe UI", system-ui, sans-serif` | Títulos y cifras destacadas | `web/app/globals.css` |
| `--font-body` | `var(--font-instrument), "Segoe UI", system-ui, sans-serif` | Texto y controles | `web/app/globals.css` |
| `--font-sora` | Sora (`next/font/google`, subset `latin`, `display: swap`) | Variable de la fuente de títulos | `web/app/layout.tsx` |
| `--font-instrument` | Instrument Sans (`next/font/google`, subset `latin`, `display: swap`) | Variable de la fuente de texto | `web/app/layout.tsx` |

- Monoespaciada: las fuentes no declaran `--font-mono`; la web usa la clase `font-mono` de Tailwind por defecto.
- **En los artboards** (sin fuentes remotas) Sora e Instrument Sans se renderizan con el respaldo que ya declaran
  los tokens: `"Segoe UI", system-ui, sans-serif`. La mono se renderiza con `ui-monospace, SFMono-Regular, Menlo,
  Consolas, "Liberation Mono", monospace` (pila por defecto de Tailwind, no declarada en las fuentes).
- Escala observada en `AuthCard.tsx`: título `font-display`, `clamp(1.6rem, 7vw, 2.25rem)`, `leading-[1.1]`,
  `font-semibold`, `tracking-[-0.02em]`. Etiquetas de campo: `text-sm font-semibold text-soft`. Campos:
  `text-base`. Botones: `text-sm font-semibold`.

## Espaciado

No hay tokens de espaciado propios en las fuentes: la web usa la escala por defecto de Tailwind. Medidas
observadas en componentes:

| Uso | Valor | Fuente |
|---|---|---|
| Alto mínimo de campos y botones | `min-h-11` | `web/app/features/auth/utils/auth.utils.ts` |
| Padding del panel de auth | `p-5` / `sm:p-7`, ancho `max-w-md` | `web/app/features/auth/components/AuthCard.tsx` |
| Separación entre campos | `gap-4` (formulario), `gap-5` (panel) | `LoginForm.tsx`, `AuthCard.tsx` |
| Alto mínimo del encabezado | `min-h-[60px]`, ancho máximo `max-w-[1480px]` | `web/app/core/components/SiteHeader.tsx` |

## Layout

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--breakpoint-menu` | `75rem` | Layout de escritorio con columna lateral | `web/app/globals.css` |
| `filtros-abiertos` (custom variant) | `(width >= 48rem) and (height >= 58rem)` | Filtros siempre visibles | `web/app/globals.css` |

## Radios y forma

| Token | Valor | Uso | Fuente |
|---|---|---|---|
| `--cut` | `14px` (valor por defecto en `.chamfer`) | Tamaño del corte de esquina (arriba a la derecha y abajo a la izquierda) | `web/app/globals.css` |

- `.chamfer`: `clip-path` con las dos esquinas cortadas. Tarjetas y paneles.
- `.slant`: `clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)`. Etiquetas inclinadas.
- Campos y botones usan `rounded-xs` de Tailwind (valor no declarado en las fuentes).

## Sombras

Las fuentes no declaran sombras de caja. La única sombra es de texto, en el destello `.flash-value`
(`web/app/globals.css`): `0 0 12px rgba(255, 238, 190, 0.95)` → `0 0 0 rgba(255, 238, 190, 0)`.
La elevación se expresa con superficie (`void` → `hull` → `hull-2`), no con sombras.

## Movimiento

| Nombre | Duración y curva | Uso | Fuente |
|---|---|---|---|
| `pop-in` | `0.28s cubic-bezier(0.2, 0.8, 0.2, 1)` (opacity 0→1, scale 0.9→1) | Entrada de arte | `web/app/globals.css` |
| `flash-value` | `0.5s ease-out` | Destello de un valor del juego al cambiar | `web/app/globals.css` |
| `skeleton-shimmer` | `1.4s linear infinite` | Barrido del esqueleto de carga | `web/app/globals.css` |
| `rise` | keyframes `translateY(40px)`, opacity 0 → none, 1 (sin duración en la fuente) | Entrada | `web/app/globals.css` |
| `fade` | keyframes opacity 0 → 1 (sin duración en la fuente) | Entrada | `web/app/globals.css` |

- Sin escalonado (stagger) declarado.
- Movimiento reducido: `pop-in`, `flash-value` y `skeleton-shimmer` solo se animan dentro de
  `@media (prefers-reduced-motion: no-preference)`; con `reduce` el estado final se muestra sin animación.
- Los botones usan `transition-colors` de Tailwind (duración no declarada en las fuentes).

## Componentes

- **Anillo de foco** (`FOCUS_RING`, `web/app/core/utils/ui.ts`): `outline-2`, `outline-offset-3`, `outline-brass`
  en `:focus-visible`. Todo control lo lleva; nunca `outline-none` suelto.
- **Botón primario** (`PRIMARY_BUTTON`, `auth.utils.ts`): `min-h-11`, ancho completo, borde y fondo `brass`, texto
  `void` `text-sm font-semibold`; hover borde y fondo `ivory`; deshabilitado `opacity-60`.
- **Botón secundario** (`SECONDARY_BUTTON`): borde `line-strong`, texto `ivory`; hover borde y texto `brass`.
- **Campo** (`INPUT_CLASS`): `min-h-11`, borde `line-strong`, fondo `void`, texto `ivory` `text-base`; hover borde
  `brass`. Etiqueta arriba, `text-sm font-semibold text-soft`. Error con `aria-invalid` y `aria-describedby`.
- **Aviso** (`ALERT_CLASS`): `border-l-2 border-brass bg-hull-2 px-3 py-2.5 text-sm text-ivory`, `role="alert"`.
  Variante de error del panel: borde `--admin-error` (`PanelHeader.tsx`).
- **Panel de auth** (`AuthCard.tsx`): fondo de órbitas (`SkyOrbits`), panel `.chamfer bg-hull` centrado,
  `max-w-md`, con el encabezado de página.
- **Encabezado de página** (`PAGE_HEADER_CLASS`, `PageHeader.tsx`): línea inferior en degradé de `brass` a
  `line` a transparente, con un rombo `brass` de 9 px rotado 45° en el extremo izquierdo.
- **Encabezado del sitio** (`SiteHeader.tsx`): `border-b border-line bg-void`; logo con rombo `brass` de 9 px y
  "AstralMeta" en `font-display` semibold; navegación (Personajes, Tier list, Conos de luz, Materiales,
  Calculadora) que en móvil pasa a una fila deslizable; zona derecha para acciones (buscador).
- **Fondo de órbitas** (`.sky-orbits`): resplandores radiales y anillos `brass` al 10 %, con máscara hacia abajo.

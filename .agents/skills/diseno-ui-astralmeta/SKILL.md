---
name: diseno-ui-astralmeta
description: Sistema visual de AstralMeta según el brief de diseño UI/UX — paleta oscura semántica, colores por elemento y vía, tipografía Sora/Inter/mono, componentes clave (tarjeta de personaje, tier grid, buscador Ctrl+K, bottom navigation) y layout mobile-first. Usala siempre que se diseñe, maquete o estilice cualquier pantalla o componente de web/, se elijan colores o fuentes, o se revise accesibilidad, aunque el pedido solo diga "que quede lindo".
---

# Diseño UI de AstralMeta

Combina con `frontend-design` (dirección estética) y `web-design-guidelines` (auditoría al terminar).
Si alguna contradice esta skill en colores, tipografía o componentes, manda esta: es el brief del proyecto.

Objetivo del brief: que el jugador encuentre una build óptima en ~15 segundos. Alta densidad de datos
sin muros de texto; escaneo rápido primero, profundidad después. Oscuro por defecto, mobile-first.

## Paleta (el color es semántico, no decorativo)

| Uso | Hex | Tailwind |
|---|---|---|
| Fondo base | `#0F172A` | slate-900 |
| Tarjetas, modales | `#1E293B` | slate-800 |
| Texto principal | `#F8FAFC` | slate-50 |
| Acento / CTA (solo acciones principales y hover) | `#38BDF8` | sky-400 |
| Variables críticas en textos de habilidad (multiplicadores) | `#FB923C` | orange-400 |

- **Elementos del juego**: cada uno con su variable CSS (US-10), mismo color en toda la app
  Ya están definidas: `--color-el-*` en `@theme` de `globals.css`, y `ELEMENTS` en `features/characters/utils/character.meta.ts` las expone por id. Usalas, no repitas hex.
- Contraste mínimo WCAG AA en texto. No transmitas información solo con color (sumá ícono o texto).
- **Excepción existente**: el catálogo de conos de luz usa su propia paleta `lc-*` (void, ivory, gold…) en
  `globals.css`. Respetala dentro de esa feature; para pantallas nuevas usá la paleta del brief salvo que
  el usuario pida unificar.

## Tipografía

| Nivel | Fuente | Tamaño |
|---|---|---|
| H1 (`"[Personaje] - Mejores Builds"`) | Sora Bold | 36–48 px |
| H2 (secciones) | Sora SemiBold | 24–30 px |
| H3 (habilidades, bonus 2 piezas) | Inter SemiBold | 18–20 px |
| Cuerpo | Inter Regular | 16 px, line-height 1.6 |
| Datos numéricos (`HP: 1125`, fórmulas) | Monospace Medium | 14 px |

Cargá fuentes con `next/font/google` como en `app/light-cones/page.tsx`.

## Componentes clave

- **Tarjeta de personaje**: retrato/ícono, nombre, indicador de parche ("Actualizado: Parche X.X");
  hover con brillo sutil del color del elemento.
- **Tier grid**: filas compactas; columnas Rango, Ícono/Nombre, MoC, PF, AS; dentro de cada tier ordenado
  por winrate; ordenar/filtrar en el cliente sin recarga.
- **Perfil de personaje**: arriba a la izquierda héroe (ícono, nombre, slider de nivel 1–80, elemento/vía,
  pros/contras); a la derecha TL;DR con top 2 reliquias y top 2 conos. Debajo, pestañas reactivas
  (Habilidades, Builds, Equipos). En móvil el TL;DR va **antes** del héroe y entra sin scroll (US-06).
- **Buscador global**: modal centrado con Ctrl+K, typeahead con íconos de personajes, conos y reliquias,
  resultados < 200 ms y estado vacío diseñado (US-01).
- **Bottom navigation** fija en móvil: Directorio, Tier List, Calculadora, Buscador (US-09).
- Diseñá siempre los estados: carga, vacío, error y 404, no solo el camino feliz.

## Componentes atómicos y reutilizables

Si un patrón aparece en dos features (estrellas de rareza, glifo de vía, chip), movelo a un lugar común en
vez de duplicarlo. Revisá `features/light-cones/components/` (`Stars`, `PathGlyph`) antes de crear uno nuevo.

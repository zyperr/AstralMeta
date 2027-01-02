---
name: historias-de-usuario
description: Backlog y requerimientos de AstralMeta (historias US-01 a US-28, TRD y brief). Usala cuando haya que implementar, planificar, estimar o revisar una funcionalidad del producto, cuando el usuario mencione un ID de historia (US-xx) o un requerimiento (RF-xx), o pregunte qué falta hacer o cuál es el siguiente paso del proyecto.
---

# Historias de usuario y requerimientos

Los documentos completos están en `references/`:
- `backlog.csv` — historias con criterios de aceptación, puntos y prioridad.
- `trd.md` — requerimientos técnicos (stack, RF/RNF, modelo de datos).
- `brief-diseno.md` — brief de UI/UX (también resumido en la skill `diseno-ui-astralmeta`).

Leé la fila de la historia en `backlog.csv` antes de empezar; no trabajes de memoria.

## Resumen del backlog

| ID | Historia | SP | Prioridad |
|---|---|---|---|
| US-01 | Buscador global Ctrl+K | 5 | Alta |
| US-02 | Directorio y perfiles de personajes (slider 1–80) | 8 | Alta |
| US-03 | Tier List filtrable por modo (MoC/PF/AS) | 5 | Alta |
| US-04 | Rastros con escalado por nivel | 5 | Alta |
| US-05 | Recomendación de builds óptimas (con tests) | 8 | Alta |
| US-06 | Resumen TL;DR above the fold | 3 | Alta |
| US-07 | Panel de administración (CMS) | 8 | Alta |
| US-08 | Autenticación JWT + bcrypt del panel | 5 | Alta |
| US-09 | Bottom navigation móvil | 2 | Media |
| US-10 | Código de colores por elemento | 2 | Media |
| US-11 | Calculadora de materiales de ascensión | 5 | Media |
| US-12 | Exportar materiales de un equipo | 3 | Media |
| US-13 | SEO técnico y meta-tags dinámicos | 3 | Media |
| US-14 | Winrate y sinergias en MoC | 8 | Media |
| US-15 | Sincronización OCR de reliquias | 8 | Baja |
| US-16 | Vincular UID y sincronizar el showcase desde Enka (reemplaza HoYoLAB; depende de US-24) | 8 | Baja |
| US-17 | Resaltado unificado del texto de juego | 3 | Media |
| US-18 | Datos de combate de habilidades y Trazacaminos sin duplicar | 5 | Alta |
| US-19 | Ficha de combate, Acheron y selector de Trazacaminos (depende de US-17 y US-18) | 5 | Alta |
| US-20 | Introducción del personaje | 3 | Media |
| US-21 | Eidolones de los personajes (depende de US-17) | 5 | Media |
| US-24 | Cuentas de jugador: email con código, Google y Discord (`docs/specs/us-24-cuentas-jugador.md`) | 13 | Media |
| US-25 | Perfil público del jugador (depende de US-16) | 8 | Media |
| US-26 | Selección múltiple con tier en el editor de builds (prototipo antes del código; después de US-16) | Por estimar | Media |
| US-27 | Combinación de sets de reliquias en las builds (prototipo antes del código; después de US-16) | Por estimar | Media |
| US-28 | Animación al quitar un personaje de Mis personajes (prototipo antes del código; después de US-16) | Por estimar | Baja |

## Cómo implementar una historia

1. Leé sus criterios de aceptación y convertilos en una checklist.
2. Ubicá qué ya existe: backend en `backend/src/<recurso>/`, frontend en `web/app/features/<feature>/`.
   Estado conocido: hay sync y endpoints de characters, items, relics, light-cones, skills y búsqueda global;
   en web hay directorio/detalle de personajes, catálogo de conos de luz y panel de administración (`/admin`).
   Terminadas y comprobadas el 2026-12-27: US-07, US-14, US-17, US-18 y US-19 (ver `docs/specs/`).
3. Usá las skills técnicas: `backend-recurso-nest`, `sincronizar-datos-starrail`,
   `frontend-feature-next`, `diseno-ui-astralmeta`.
4. Respetá los requisitos no funcionales del TRD: API con TTFB < 150 ms, carga web < 1,5 s (imágenes WebP),
   backend stateless, endpoints de escritura con JWT, tests unitarios para cálculos de stats.
5. Al terminar, repasá cada criterio y decí cuáles se cumplen y cuáles quedan pendientes.
6. Rama `feat/<nombre>` desde `desarrollo` (skill `flujo-git`); mencioná el ID en el commit.

## Modelo de datos objetivo (TRD)

Character, Skill/Trace (escalado en JSONB), LightCone, RelicSet (bonus 2 y 4 piezas) y OptimalBuild
(tabla asociativa personaje ↔ conos ↔ sets con `priority_tier` S/A/B). Las entidades actuales ya se
apartan algo del TRD (p. ej. stats base en promociones, superposiciones en jsonb): seguí lo que hay en el
código y anotá la diferencia si importa para la historia.

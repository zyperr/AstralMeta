# .agents — Skills de AstralMeta

Instrucciones para agentes de IA (Claude Code, Codex, Cursor, etc.) que trabajen en este repo.
Cada carpeta de `skills/` tiene un `SKILL.md` con frontmatter (`name`, `description`): el agente lee la
descripción para decidir cuándo usarla y carga el resto solo si aplica.

| Skill | Cuándo usarla |
|---|---|
| `backend-recurso-nest` | Crear o modificar un módulo/endpoint del backend NestJS (entidad, servicio, controlador). |
| `sincronizar-datos-starrail` | Traer o actualizar datos del juego desde StarRailRes (`POST /<recurso>/sync`). |
| `frontend-feature-next` | Crear o modificar una pantalla/feature en `web/` (Next.js 16 + Tailwind 4). |
| `diseno-ui-astralmeta` | Decidir colores, tipografía, componentes o layout de cualquier pantalla. |
| `historias-de-usuario` | Implementar o revisar una historia del backlog (US-01 a US-16) y sus criterios. |
| `entorno-local` | Levantar el proyecto, Docker, variables de entorno o errores de arranque. |
| `flujo-git` | Ramas, commits y merges. |

### Skills externas (instaladas con `npx skills`, registradas en `skills-lock.json`)

| Skill | Origen | Cuándo usarla |
|---|---|---|
| `frontend-design` | anthropics/skills | Dirección estética al crear o rehacer UI, para que no quede genérica. |
| `web-design-guidelines` | vercel-labs/agent-skills | Auditar código de UI (accesibilidad, UX, rendimiento) y reportar `archivo:línea`. |

Las externas también están copiadas en `.claude/skills/` para Claude Code. Para actualizarlas: `npx skills update -p`.
Si una externa contradice el brief del proyecto (paleta, tipografía), manda `diseno-ui-astralmeta`.

Documentos de producto de referencia: `skills/historias-de-usuario/references/`
(TRD, brief de diseño y backlog).

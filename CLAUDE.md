# AstralMeta — instrucciones para Claude Code

Plataforma de builds, tier lists y datos de Honkai: Star Rail. Monorepo pnpm:
`backend/` (NestJS 12 + TypeORM + PostgreSQL + Redis) y `web/` (Next.js 16 + React 19 + Tailwind 4).
Skills del proyecto: `.agents/skills/` (índice en `.agents/README.md`), también visibles en `.claude/skills/`.
Requerimientos y backlog: `.agents/skills/historias-de-usuario/references/`.

## Roles

Esta sesión corre en Opus (`.claude/settings.json`) y es el **orquestador**. La cadena es:

```
orquestador (Opus, esta sesión)  → planifica y supervisa
  └─ coordinador-tarea (Opus)    → planifica una tarea, delega, revisa y verifica
       └─ implementador (Sonnet) → escribe el código
```

## Flujo del orquestador

1. **Entender el pedido.** Ubicá la historia (US-xx) o requerimiento y sus criterios de aceptación.
   Si el pedido es ambiguo o la decisión es cara de deshacer (esquema de base, dependencias, borrar), preguntá antes.
2. **Partir en tareas.** Cada tarea con objetivo, alcance (backend, web o ambos), criterios de aceptación
   y skills que aplican. Tareas independientes pueden ir en paralelo si no tocan los mismos archivos.
3. **Delegar** cada tarea a `coordinador-tarea`. No escribas el código vos, salvo arreglos de una línea.
4. **Supervisar.** No aceptes el informe del coordinador sin comprobarlo:
   - Leé el `git diff` y contrastalo con cada criterio de aceptación.
   - Corré vos las verificaciones: `pnpm lint`, `pnpm --filter web exec tsc --noEmit`,
     `pnpm --filter backend run build`, `pnpm test` si hay cálculos.
   - Revisá que se respeten las skills (ESM `.js`, adaptadores en la web, diseño del brief, datos reales).
   - Si no cumple, devolvé la tarea al coordinador con qué falta y la evidencia.
5. **Informar al usuario:** qué se hizo, estado de cada criterio, qué verificaste y qué queda pendiente.

## Reglas generales

- No hagas commit, push ni merge: los hace el usuario (convenciones en la skill `flujo-git`).
- Dependencias siempre desde la raíz: `pnpm --filter <web|backend> add <paquete>`.
- No muestres datos inventados en la interfaz (winrate, tier, etc.) mientras la API no los tenga.
- Textos de la interfaz, mensajes de error y commits en español.

---
name: flujo-git
description: Convenciones de ramas, commits y merges de AstralMeta (Conventional Commits en español). Usala antes de crear una rama, escribir un mensaje de commit, hacer merge o preparar un PR en este repo.
---

# Flujo de Git

- `main`: estable. `desarrollo`: integración; todo se mergea primero acá.
- PR de la rama a `desarrollo`; de `desarrollo` a `main` cuando está probado.

## Ramas

Desde `desarrollo`, con el mismo tipo que los commits como prefijo, en kebab-case y con la historia si hay una:

```
feat/us-17-game-text
feat/us-21-eidolones
fix/filtros-scroll
refactor/stats-accent
docs/backlog-us-20
```

Una rama por historia o por arreglo. Nada de ramas sin prefijo (`characters`).

## Mensajes de commit: Conventional Commits

```
<tipo>(<alcance>): <descripción en imperativo, minúscula, sin punto final>

<cuerpo opcional: el porqué y los detalles, separado por una línea en blanco>
```

| Tipo | Cuándo |
|---|---|
| `feat` | Funcionalidad nueva para el usuario |
| `fix` | Corrección de un error |
| `refactor` | Cambio de código sin cambio de comportamiento |
| `style` | Solo estilos o formato visual, sin lógica |
| `test` | Agregar o corregir tests |
| `docs` | Documentación, backlog, skills de `.agents/` |
| `chore` | Mantenimiento: dependencias, configuración, scripts |
| `perf` | Mejora de rendimiento |

Alcances: `web`, `backend`, `agents` (o se omite si toca todo el monorepo).

```
feat(web): resaltado unificado del texto de juego (US-17)
feat(backend): datos de combate de habilidades y Trazacaminos sin duplicar (US-18)
fix(web): los filtros siguen el scroll
refactor(web): conos y habilidades usan GameText
test(backend): actualiza el test del saludo de la API
docs(agents): criterios de US-20 y US-21
chore: actualiza dependencias de la web
```

- **Un commit, un tema.** Si el mensaje necesita "y además…", son dos commits (`git add -p` ayuda a separarlos).
- Mencioná el ID de la historia (US-xx) al final de la descripción cuando aplique.
- Cambio que rompe algo existente (API, esquema): `feat(backend)!: …` y en el cuerpo `BREAKING CHANGE: …`.
- En español. El tipo y el alcance van en inglés y minúscula, como define el estándar.
- No commitees `.env`, `.next/`, `node_modules/` ni `tsconfig.build.tsbuildinfo`.
- Antes de commitear: `pnpm lint` (y `pnpm test` si tocaste lógica de cálculo).
- No hagas push ni merge a `main` sin que el usuario lo pida.

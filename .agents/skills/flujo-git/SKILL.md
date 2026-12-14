---
name: flujo-git
description: Convenciones de ramas, commits y merges de AstralMeta. Usala antes de crear una rama, escribir un mensaje de commit, hacer merge o preparar un PR en este repo.
---

# Flujo de Git

- `main`: estable. `desarrollo`: integración; todo se mergea primero acá.
- Ramas de trabajo desde `desarrollo`: `feat/<tema>` (ej. `feat/reliquias`, `feat/lightCones`),
  `fix/<tema>` para correcciones.
- PR de la rama a `desarrollo`; de `desarrollo` a `main` cuando está probado.

## Mensajes de commit

En español, con prefijo entre corchetes según el tipo de cambio (se pueden combinar):

```
[ADD] Endpoint de sets de reliquias con paginación (US-02)
[FIX] Los id se guardaban como string en vez de entero
[UPDATE] Se reorganizan las carpetas de skills
[ADD][FIX] Catálogo de conos de luz y corrección de rutas de imágenes
```

- Mencioná el ID de la historia (US-xx) cuando aplique.
- No commitees `.env`, `.next/`, `node_modules/` ni `tsconfig.build.tsbuildinfo`.
- Antes de commitear: `pnpm lint` (y `pnpm test` en backend si tocaste lógica de cálculo).
- No hagas push ni merge a `main` sin que el usuario lo pida.

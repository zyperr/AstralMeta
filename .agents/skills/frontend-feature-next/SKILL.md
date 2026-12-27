---
name: frontend-feature-next
description: Cómo crear o modificar una pantalla o feature del frontend de AstralMeta (web/, Next.js 16 App Router + React 19 + Tailwind 4) consumiendo la API NestJS — estructura features/, interfaces Api vs modelo, adaptadores, servicios en Server Components, metadata SEO. Usala siempre que haya que tocar algo en web/, agregar una página, un componente, un fetch al backend o un filtro de catálogo.
---

# Feature nueva en el frontend (Next.js)

## Antes de escribir código

Next.js 16 tiene cambios incompatibles con lo que sabés de versiones anteriores. Leé la guía que aplique
en `web/node_modules/next/dist/docs/` (01-app, 03-architecture…) antes de usar una API de Next
(ver `web/AGENTS.md`). Si `next dev` vuelve a agregar ese bloque a AGENTS.md, commitealo.

## Estructura (copiá `app/features/light-cones/`, es la referencia)

```
web/app/
├── <ruta>/page.tsx                       # Server Component: pide datos y arma la página
└── features/<feature>/
    ├── interfaces/<feature>.interface.ts # <X>Api (lo que devuelve el backend) y <X> (modelo de pantalla)
    ├── utils/<feature>.adapter.ts        # to<X>(api): <X> | null  — único lugar que conoce el formato de la API
    ├── utils/<feature>.utils.ts          # constantes de UI (etiquetas, estilos por rareza/vía)
    ├── services/<feature>.service.ts     # fetch al backend
    ├── components/                       # PascalCase.tsx, "use client" solo si hay interacción
    └── styles/<feature>.css              # solo lo que Tailwind no resuelve
```

## Reglas

- **Separá API y modelo**: la interfaz `<X>Api` refleja la entidad del backend (comentá qué archivo de
  `backend/src` hay que mantener sincronizado). Los componentes solo usan el modelo. Si el backend cambia,
  se toca solo el adaptador.
- **El adaptador no rompe la lista**: si un dato no se reconoce (vía o rareza nueva), devuelve `null`,
  hace `console.warn` y se filtra. Los campos que la API aún no trae quedan opcionales y no se muestran.
- **Fetch en el servidor**: los servicios usan `process.env.API_URL` (definida en `web/.env.local`, termina
  en `/`) desde Server Components, así la URL no llega al navegador y no hace falta CORS. Agregá
  `next: { revalidate: 3600 }` en catálogos que cambian por parche. Armá query params con `URLSearchParams`.
  Si `!res.ok`, lanzá un `Error` en español. No dejes `console.log` de depuración.
- **Respuesta paginada**: `{ data, meta: { total, page, last_page } }`.
- **Imágenes**: rutas relativas del backend + `ASSET_BASE` (StarRailRes). Centralizalo en el adaptador.
- **Interactividad** (filtros, sliders de nivel, tilt de cartas): componente cliente que recibe el catálogo
  ya cargado como prop y filtra en memoria; el backlog pide filtrar sin recarga y en < 300 ms.
- **SEO** (US-13): cada `page.tsx` exporta `metadata` (o `generateMetadata` en rutas dinámicas como
  `characters/[id]`) con `title: "<Algo>"` (el layout agrega " | AstralMeta" con su template), `alternates.canonical` y, en los detalles, Open Graph extendiendo `BASE_OPEN_GRAPH` de `core/utils/site.ts`, y descripción en español. Un solo `<h1>` por página,
  `<h2>` por sección.
- **Código compartido**: lo común entre features (meta del juego, componentes de filtro, hooks) vive en
  `web/app/core/`; una feature nunca importa de otra.
- **Filtros de catálogo**: se sincronizan con la URL mediante `parseFilters` / `filtersToSearch` (y
  `DEFAULT_FILTERS`) en el adaptador de la feature, con el hook `core/hooks/useUrlFilters.ts`.
- Estilos: tokens de `app/globals.css` (`@theme`). Las fuentes se cargan una sola vez en `app/layout.tsx`
  (no en las páginas). Para decisiones visuales seguí la skill `diseno-ui-astralmeta`.
- Lint: `pnpm lint` en `web/`. Dev server: `pnpm dev` (puerto 4000).

## Panel de administración (`features/admin/`)

Especificación: `docs/specs/us-07-panel-admin.md`. El `PUT` reemplaza todo el contenido, así que lo que el editor
no muestre se borra al publicar.

- Toda página llama a `requireAdmin()`. La Server Action de publicar usa `getAccess()` y devuelve el estado, porque
  redirigir perdería lo escrito.
- Leé con `loadEditableContent` (sin caché), nunca con los adaptadores públicos: omiten lo que no reconocen.
- Un dato que el editor no puede representar no se omite: el lector del borrador (`readBuildDraft`,
  `readSummaryDraft`, `toTierDraft`) devuelve los motivos y se bloquea la edición.
- Un editor nuevo usa `usePublishDraft`, `PublishBar` y `ClearDraftButton`, y suma su tipo a `PublishTarget`,
  `parsePublishRequest` y `content-version.ts` (de ahí sale la detección de conflictos).
- La lógica de edición son funciones puras en `utils/*-draft.ts`, con tests.

## Checklist al terminar

- [ ] La página carga con el backend levantado y datos sincronizados.
- [ ] Sin errores en consola del navegador ni de Next.
- [ ] Funciona en móvil (mobile-first) y con teclado (foco visible).
- [ ] Metadata y jerarquía H1/H2 correctas.

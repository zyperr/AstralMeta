# **Brief de Diseño UI/UX: Plataforma AstralMeta**

**Autor:** Maximiliano Vera  
**Rol:** Experto Senior en Diseño UI/UX y CRO  
**Fecha:** 5 de Septiembre de 2026  
**Contexto Técnico:** Arquitectura Next.js, SSR, React, Tailwind CSS (enfoque Mobile-First).

## **1\. Visión y Objetivos de Diseño**

El diseño de AstralMeta debe reflejar velocidad, precisión técnica y madurez de datos. Su principal objetivo es consolidar a los dos tipos de usuarios identificados ("Min-Maxer" y "Casual") en una única experiencia de alta densidad de datos. La interfaz debe permitir un escanéo rápido sin sacrificar la profundidad, eliminando la sensación de "muros de texto" de wikis tradicionales y convirtiendo al usuario en un interactuador activo.

### **Objetivos UI/UX Principales:**

> * **CRO:** Reducir el tiempo hasta la toma de decisión (encontrar una build óptima) de 2 minutos a 15 segundos.  
> * **Usabilidad:** Mantener la consistencia visual y la jerarquía de la información, permitiendo la navegación fluida a una mano en dispositivos móviles (Bottom Navigation Bar).  
> * **Aesthetic:** Crear una identidad visual premium inspirada en interfaces de alta densidad de información de juegos competitivos modernos y el estilo tecnológico-espacial del lore de Honkai: Star Rail.

## **2\. Paleta de Colores y Significado Semántico**

La paleta debe ser "oscura por defecto" (para comodidad visual en gaming y resaltar los colores de los elementos gráficos), con un enfoque estricto en el uso del color como herramienta semántica y de jerarquía, no solo decorativa.

| Categoría | Hex Code | Uso y Justificación (CRO/UX)   |
| :---- | :---- | :---- |
| Canvas/Fondo | \#0F172A (Slate 900\) | Fondo base principal. Reduce la fatiga visual. Evoca el espacio profundo (Expreso Astral). |
| Superficie/Tarjetas | \#1E293B (Slate 800\) | Fondo para tarjetas, modales y secciones elevadas. Crea profundidad visual. |
| Texto Primario | \#F8FAFC (Slate 50\) | Máximo contraste para cuerpos de texto y nombres de personajes. Legibilidad garantizada. |
| Acento/CTA | \#38BDF8 (Sky 400\) | Usado exclusivamente para botones interactivos principales ("Copiar Build", "Ver Guía") y estados hover. Guía la atención hacia la conversión. |
| Highlight Semántico | \#FB923C (Orange 400\) | Resalta variables críticas dentro del texto de habilidades (ej. multiplicadores). Crucial para el usuario Min-Maxer. |
| Código de Elementos | \#A855F7 (Purple) | Violeta para Lightning, Rojo para Fire. Vincula visualmente el dato con la mecánica del juego de forma instantánea. |

## **3\. Tipografía y Jerarquía Visual**

Utilizaremos una familia de fuentes moderna, geométrica pero con una sutil legibilidad humanista (ej. Inter, Sora, Rajdhani). La jerarquía debe ser estricta para responder a las keywords de SEO (H1, H2) y guiar el escaneo rápido.

| Elemento | Fuente/Peso | Tamaño/Uso | Ejemplo/Justificación UX   |
| :---- | :---- | :---- | :---- |
| H1 | Sora / Bold | 36px \- 48px | "\[Personaje\] \- Mejores Builds". SEO y confirmación instantánea de contenido. |
| H2 | Sora / SemiBold | 24px \- 30px | "Habilidades y Rastros". Semántica clara para subsecciones. |
| H3 | Inter / SemiBold | 18px \- 20px | Nombres de habilidades o bonificaciones de 2 piezas. |
| Cuerpo (Body) | Inter / Regular | 16px / Line-height: 1.6 | Texto descriptivo de las habilidades. Prioriza la legibilidad. |
| Datos (Mono) | Monospace / Medium | 14px | "HP: 1125". Usado para valores numéricos puros y fórmulas. Evoca el terminal de datos. |

## **4\. Componentes Clave y Estilo Visual**

El sistema de diseño debe ser atómico. Los componentes deben ser reutilizables, reactivos y diseñados para la máxima densidad de datos sin parecer desordenados.

> * **Tarjetas de Personaje (Character Card):** Icono circular (o portrait recortado), nombre, y una barra de "Freshness" (Actualizado: Parche X.X). Hover: Sutil iluminación del color del elemento.  
> * **Tabla Tier List (Tier Grid):** Filas compactas. Columnas: Rango, Icono/Nombre, Modos (MoC, PF, AS). La columna MoC debe permitir ordenar la tabla por winrate de forma dinámica sin recarga de red.  
> * **Pestañas Unificadas (Consolidated Tabs):** Para evitar clics innecesarios, agrupar Kit/Review/Builds bajo una única vista de "Perfil" que se hidrate dinámicamente con datos REST, permitiendo variables interactivas (ej. Slider de nivel).  
> * **Modal Global (Search):** Un modal centrado en pantalla, accesible vía Ctrl+K. El input debe ser predictivo y devolver iconos de personajes, conos de luz y reliquias en microsegundos.

## **5\. Arquitectura y Aproximación de Pantallas Clave (Escritorio/Móvil)**

### **A. Página de Inicio (Home) \- Enfoque: Hero Section Limpio**

> 1. **Barra de Búsqueda Universal (Ctrl+K):** Prominente en el centro del Hero. Herramienta principal de navegación.  
> 2. **Atajos de SEO Técnico (Long-Tail):** Botones rápidos debajo del buscador: "Calculadora de Farmeo de Materiales", "Tier List de Parche X.X".  
> 3. **Eventos Actuales:** Tarjeta dinámica del MoC/PF actual con cuenta regresiva. Reemplaza la carga cognitiva por un CTA directo a "Ver Equipos Recomendados".

### **B. Perfil de Personaje \- Enfoque: Densidad de Datos Consolidada ("Above the Fold")**

**Estructura (Desktop):**

> * **Hero Section (Izquierda):** Icono, nombre, nivel slider (1-80), elemento/vía. Bloque de Pros/Contras adelantado justo debajo.  
> * **TL;DR Quick Build (Derecha):** Iconos de los top 2 sets de reliquias y top 2 conos de luz con micro-texto. El usuario casual no necesita hacer scroll.  
> * **Sección Central (Full Width):** Pestañas reactivas para Habilidades (con multiplicadores interactivos), Builds Detalladas y Equipos (grids de iconos con winrates en MoC/PF).

**Ajuste Móvil (CRO):** El bloque de TL;DR Quick Build se mueve encima del Hero Section para cargarse primero. Se implementa una "Bottom Navigation Bar" fijada a pantalla para navegación táctil con el pulgar.

### **C. Tier List \- Enfoque: Interactividad y Filtros Instantáneos**

> 1. **Barra de Filtros Reactiva:** Selectores de Elemento, Vía y Modo de Juego. Usando React, el grid se actualiza en microsegundos.  
> 2. **Grid Tiered (T0 a T5):** Las filas están ordenadas internamente por winrate (no alfabéticamente). El usuario casual ve a los mejores primero; el Min-Maxer ve el dato puro de winrate.

## **6\. Pantallas Adicionales Requeridas (Gap Analysis)**

A partir del análisis de los documentos de producto (DRP, TRD) y de sitios de referencia del mismo nicho, se identificaron pantallas que el sistema de diseño debe cubrir además de Home, Tier List y Perfil de Personaje. Se agrupan según su urgencia dentro del roadmap de implementación.

### **A. Imprescindibles (Fase 1-2)**

| Pantalla | Justificación | Prioridad |
| :---- | :---- | :---- |
| Directorio de Personajes | Grilla/roster completo con filtros por elemento, vía y rareza. Es el punto de entrada real para el usuario Casual que no conoce el nombre exacto del personaje. | Alta |
| Catálogo de Conos de Luz | La entidad LightCone es de primer nivel en el modelo de datos, pero hoy solo existe como ícono dentro del perfil de personaje. Necesita listado y ficha propia para comparar entre sí. | Alta |
| Catálogo de Sets de Reliquias | Mismo caso que LightCone: página propia por RelicSet (qué personajes lo usan, bonus 2pc/4pc) suma SEO long-tail, clave en la estrategia frente a la competencia. | Alta |
| Calculadora de Materiales de Ascensión | Requisito funcional explícito (RF-04, "Should Have"). Necesita pantalla propia: selector de hasta 4 personajes y tabla de materiales totales. | Media-Alta |
| Team Builder / Equipos Recomendados | El Home promete un CTA a "Ver Equipos Recomendados" y la Tier List filtra por modo, pero falta una pantalla dedicada a armar y comparar una composición de 4 personajes con winrate. | Media-Alta |
| Panel de Administración (CMS) | Requisito técnico central para actualizar Tier Lists sin redeploy. Interfaz interna con su propio flujo (login, editor de tiers, editor de builds). | Alta |

### **B. Fase 3 / Nice-to-have**

| Pantalla | Justificación | Prioridad |
| :---- | :---- | :---- |
| Guías por Modo de Juego (MoC/PF/AS) | Estrategias de boss y rotaciones más allá del ranking numérico. Refuerza el posicionamiento long-tail definido como mitigación de riesgo frente a la competencia. | Media |
| Comparador de Personajes (A vs B) | Herramienta directa para el objetivo CRO de bajar la decisión a 15 segundos: comparar dos personajes lado a lado sin abrir pestañas separadas. | Media |
| Novedades / Parches (Changelog) | Le da un hogar navegable a la fecha de "Última Actualización" usada como prueba social en el TL;DR de personaje. | Baja-Media |
| Estados vacíos / sin resultados del buscador | El modal Ctrl+K necesita un estado de "0 resultados" diseñado, no solo el happy path. | Baja |
| Perfil de Usuario / Mi Inventario | Solo aplica si se avanza con la sincronización OCR o HoYoLAB (marcada como opcional/Baja en el backlog). | Baja |
| 404 / Error / Sin conexión | Estado de error no contemplado en el brief; relevante dado el enfoque en SSR y picos de tráfico. | Baja |
| Acerca de / Contacto / Legal | Necesario para SEO técnico y credibilidad del sitio. | Baja |


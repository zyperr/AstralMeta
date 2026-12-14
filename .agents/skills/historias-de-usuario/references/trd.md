# **Documento de Requerimientos Técnicos (TRD): AstralMeta**

**Autor:** Maximiliano Vera  
**Rol:** Arquitecto de Software / Desarrollador Backend  
**Fecha:** 5 de Septiembre de 2026

## **1\. Introducción y Objetivos**

El proyecto **AstralMeta** es una plataforma web integral diseñada para la comunidad de Honkai: Star Rail. Su propósito es centralizar la información del metajuego, permitiendo a jugadores de todos los niveles buscar personajes, analizar builds, entender la capacidad de los ítems y descubrir composiciones de equipos óptimas para eventos específicos del juego.

**Objetivos Técnicos Principales:**

> * Diseñar una arquitectura escalable y de alta disponibilidad que soporte picos de tráfico durante actualizaciones del juego.  
> * Implementar Server-Side Rendering (SSR) para garantizar una indexación SEO perfecta.  
> * Construir un ecosistema que demuestre madurez técnica, aplicando patrones de diseño empresariales.

## **2\. Arquitectura del Sistema Propuesta**

La selección de este stack tecnológico no es casual; está diseñada estratégicamente para consolidar un perfil altamente competitivo en el mercado de desarrollo backend. Al implementar arquitecturas empresariales, el proyecto servirá como un portafolio de alto nivel que justifica pretensiones salariales competitivas en el sector IT.

| Capa | Tecnología Seleccionada | Justificación (Impacto en Empleabilidad y Rendimiento)   |
| :---- | :---- | :---- |
| **Frontend** | React.js con Next.js \+ Tailwind CSS | Next.js soluciona el problema de SEO de las aplicaciones SPA (Single Page Applications) mediante SSR. Demuestra habilidad para construir interfaces reactivas, modernas y preparadas para posicionamiento orgánico. |
| **Backend** | Java (Spring Boot) o Node.js (NestJS con TypeScript) | El desarrollo del backend utilizando Java (Spring Boot) o TypeScript (NestJS) expone el dominio de programación orientada a objetos, inyección de dependencias y patrones de diseño (MVC, Repository). Construir una API RESTful sólida con estos frameworks empresariales es la prueba técnica por excelencia para asegurar posiciones backend. |
| **Base de Datos** | PostgreSQL | El modelado de datos de un juego (Personaje \-\> Rastros \-\> Reliquias) es altamente relacional. PostgreSQL expone un manejo robusto de bases de datos relacionales, integridad referencial y consultas SQL complejas. |
| **Caché** | Redis | Implementar una capa de caché en memoria reducirá la carga de la base de datos para lecturas repetitivas (ej. Tier Lists). Mostrar experiencia con Redis eleva un perfil técnico al demostrar entendimiento de optimización a escala. |
| **Infraestructura** | Docker & Docker Compose | La contenerización con Docker asegurará una paridad total entre los despliegues en la nube y el entorno de desarrollo local en sistemas basados en Linux. Demuestra excelentes prácticas de DevOps. |

## **3\. Requerimientos Funcionales**

| Módulo | ID | Descripción de Funcionalidad   |
| :---- | :---- | :---- |
| **Búsqueda (Core)** | RF-01 | El sistema debe permitir la búsqueda global predictiva ("Typeahead") de personajes, armas y reliquias en la barra de navegación principal. |
| **Directorio** | RF-02 | El sistema debe mostrar perfiles individuales de personajes detallando stats base (con un slider interactivo del nivel 1 al 80). |
| **Builds** | RF-03 | El sistema debe recomendar los sets de reliquias y ornamentos planetarios óptimos, calculando el impacto matemático de los modificadores de estadísticas. |
| **Constructores** | RF-04 | El sistema debe incluir una calculadora de "Materiales de Ascensión", permitiendo seleccionar personajes y sumarizando el inventario necesario. |
| **Eventos y Meta** | RF-05 | El sistema debe permitir filtrar Tier Lists y recomendaciones de equipos según el contexto del juego (Memory of Chaos, Pure Fiction, Apocalyptic Shadow). |

## **4\. Requerimientos No Funcionales**

| Categoría | Especificación Técnica   |
| :---- | :---- |
| **Rendimiento** | El *Time to First Byte* (TTFB) de la API REST debe ser inferior a 150ms. La carga inicial de la web no debe superar 1.5 segundos (optimizando imágenes en formato WebP). |
| **Escalabilidad y Disponibilidad** | La arquitectura backend debe ser *Stateless* (sin estado), permitiendo el escalado horizontal de contenedores para asegurar un 99.9% de uptime durante picos de tráfico. |
| **Seguridad** | Los endpoints de modificación de base de datos (Admin Panel) deben estar protegidos por autenticación basada en JWT (JSON Web Tokens) y cifrado bcrypt. Se deben mitigar ataques de inyección SQL mediante el uso de herramientas ORM (ej. Hibernate o TypeORM). |
| **Mantenibilidad** | El código debe seguir los principios SOLID y la arquitectura en capas (Controladores, Servicios, Repositorios). Se requerirá cobertura de pruebas unitarias (JUnit o Jest) para la lógica de cálculo de estadísticas. |

## **5\. Modelado de Datos e Integraciones**

### **Entidades Principales (Esquema Relacional)**

> * **Character (Personaje):** id, name, rarity, path, element, base\_hp, base\_atk, base\_def, base\_spd.  
> * **Skill/Trace (Habilidad):** id, character\_id (FK), type (Basic, Skill, Ultimate, Talent), scaling\_multipliers (JSONB).  
> * **LightCone (Cono de Luz):** id, name, path, passive\_effect.  
> * **RelicSet (Set de Reliquia):** id, name, two\_piece\_bonus, four\_piece\_bonus.  
> * **OptimalBuild (Build Óptima):** Tabla asociativa que vincula un Character con LightCones recomendados y RelicSets, incluyendo una columna de priority\_tier (S, A, B).

### **Integraciones / APIs Externas**

> * **Cloudinary o AWS S3:** Para el almacenamiento distribuido y entrega (CDN) de todos los assets gráficos y recursos visuales.  
> * **HoYoLAB Battle Chronicle API (Opcional a futuro):** Integración mediante endpoints expuestos para sincronizar datos o extraer métricas de uso reales.

## **6\. Restricciones y Supuestos**

> * **Dependencia de Datos del Juego:** El esquema asume que las mecánicas base de combate (tipos de debilidad, cálculos de daño) no sufrirán rediseños masivos por parte de la desarrolladora. Si esto ocurre, la estructura de la base de datos deberá migrarse.  
> * **Gestión de Costos (Infraestructura):** Se asume el despliegue inicial en capas de bajo costo (ej. Vercel para frontend, y contenedores alojados en Render o instancias básicas de AWS para el backend). La implementación de Redis deberá ser monitoreada estrictamente para no exceder los límites de memoria gratuitos/básicos.  
> * **Mantenimiento de Contenido:** Se asume la creación inicial de un panel de administrador básico (CMS propio) para que el contenido de las Tier Lists pueda actualizarse vía base de datos sin depender de nuevos despliegues de código.
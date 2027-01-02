# US-26 Selección múltiple con tier en el editor de builds — seguimiento ODD

Rama `feat/us-26-seleccion-multiple` desde `desarrollo`. Historia en `.agents/skills/historias-de-usuario/references/backlog.csv`.
Primero el prototipo en `design/`; sin código de la app hasta que el usuario lo apruebe. El usuario hace los commits.

## Specs

- S1: Pedido del usuario (2026-12-31): "cuando un usuario administrador este editando o creando una build en los ornamentos se pueda seleccionar varios ornamentos al mismo tiempo, y al seleccionarlos poder elegir si son tier S/A/B para dicha reliquia lo mismo para el cono de luz".
- S2: Criterio 1: "Primero un prototipo visual en design/, corregido y aprobado por el usuario; sin código de la app hasta entonces."
- S3: Criterio 2: "En ornamentos y en conos de luz se marcan varios a la vez y, ya seleccionados, se elige S, A o B."
- S4: Criterio 3: "Vale al crear y al editar una build."
- S5: Modal: "capaz lo mejor seria que esto sea un modal ya que al agregar varios la ui va saltando y colocandose mas abajo dependiendo de cuando agregastes". Vale para conos, sets y ornamentos (L6).
- S6: Filas: "Se le podria agregar animaciones para cuando este se mueve de lugar, y tener la posiblidad de arrastrarlo asi arriba o hacia abajo [...] sin perder los elementos actuales".
- S7: Tarjetas: "la caja que contiene la informacion deberia de tener los mimos tamaños para evitar que una caja sea mas grande que otra y se vea desalineado".
- S8: Nota: "capaz lo mejor seria hacer que se aun mini modal tambien el de las notas para que no mueva la ui al abrirse el menu para colocar el texto".
- S9: Deshacer: "Para que varios cambios a la vez pueda ofrecer un deshacer se deberia de crear una pila con LIFO, y en todo caso hacer  que este sea una funcionalidad core y reutilizable atraves de la aplicacion."

## Tasks

| ID | Tarea | Specs | Ruta | Estado | Evidencia |
|---|---|---|---|---|---|
| T1 | Prototipo con tres direcciones en `design/builds-seleccion-multiple/` | S1-S4 | gentle-ai-worker | hecha | L3, L8; `design/builds-seleccion-multiple/`; sin commit |
| T2 | Aprobación del usuario y ajustes del prototipo | S2 | usuario | hecha | L4-L9: elegida `01-marcar-y-repartir.html` |
| T3 | Implementar `01-marcar-y-repartir.html` en el panel | S1, S3-S6 | gentle-ai-worker + gentle-ai-verify | hecha | "Diseño T3"; L9-L13; commits 6a6f0f1, 8a0d77d, 4070b42 |
| T5 | Ajustes de la prueba manual: tarjetas iguales, nota en un mini modal y deshacer con pila reutilizable | S7-S9 | gentle-ai-worker + gentle-ai-verify | en verificación | "Diseño T5"; L13-L15; sin commit |
| T4 | Revisión, prueba manual y PR | S1-S4 | — | pendiente | — |

## Diseño T1

Hoy (`BuildPicker`, `BuildRow`, `BuildEditor`, `utils/build-draft.ts`): se elige la prioridad antes de buscar y cada toque agrega un solo
ítem. Después, cada fila permite cambiar S/A/B, moverla dentro de su prioridad, escribir una nota de hasta 280 caracteres y quitarla.

Lo que no cambia en ninguna dirección:
- Orden S → A → B, y el orden elegido dentro de cada prioridad. Lo nuevo entra al final de su prioridad.
- Máximo 30 recomendaciones por build, sumando conos, sets y ornamentos. Las notas y lo ya cargado se conservan.
- Buscador sin tildes; en conos, filtro por la vía del personaje o todas. Buscar o filtrar no pierde lo marcado.
- Nada se publica hasta el botón de publicar del panel.

Direcciones:
1. **Marcar y repartir:** en el catálogo se marcan varios; una bandeja muestra los marcados con S/A/B en cada uno y un atajo para
   ponerlos todos igual; "Agregar N" los pasa a la build.
2. **Tablero S / A / B:** la build se ve como tres franjas; se marcan varios y se mandan juntos a una franja. Cambiar de prioridad es
   mandarlos a otra.
3. **En la misma tarjeta:** cada tarjeta del catálogo tiene sus S/A/B; tocar una letra agrega el ítem al instante y tocarla de nuevo lo
   quita. Sin bandeja ni paso de confirmar.

## Diseño T3 (spec visual: `design/builds-seleccion-multiple/01-marcar-y-repartir.html`)

- Solo web, en `web/app/features/admin`. La API, el cuerpo que se publica y los límites no cambian. Sin dependencias nuevas: el arrastre
  es propio, con eventos de puntero.
- Lógica pura en `utils/build-draft.ts` (con tests): agregar un lote (cada ítem al final de su prioridad, en el orden marcado, todo o nada
  si no entra en los 30), mover un ítem a una prioridad y un puesto, cambiar la prioridad de varios, quitar varios. Deshacer vuelve exacto:
  prioridad, puesto y nota, sin pisar lo que se haya editado después.
- Lo marcado sin agregar vive en el editor, no en el modal: sobrevive a cerrar, buscar y filtrar, y no forma parte del borrador. Publicar
  avisa que hay ítems marcados sin agregar.
- Modal con `ModalDialog` de `core/`: si hace falta una variante (ancho grande, alto completo en móvil) se agrega sin tocar las actuales.
- Filas: manija, número, separadores S/A/B, zona para soltar en una prioridad vacía y todo lo que ya existe (S/A/B, nota con su contador,
  flechas, quitar). Arrastrar a otra prioridad la cambia y ofrece Deshacer. Con teclado: Espacio, flechas, Espacio o Escape.
- Animación de 200 ms solo con `transform`; con movimiento reducido, ninguna.
- Los textos nuevos y los que se toquen van en voseo. Los íconos reales reemplazan a los glifos del prototipo.

## Diseño T5

- **Tarjetas del catálogo:** todas del mismo alto, en todas las filas y en las tres secciones, tengan nombre de una o dos líneas y estén
  marcadas, en la build o libres. El nombre ocupa hasta dos líneas; si no entra, se corta con puntos suspensivos y el completo queda
  accesible. Ícono, nombre, etiqueta y casilla alineados igual en todas.
- **Nota:** "Nota" / "Editar nota" abre un mini modal (`ModalDialog` `center`) con el nombre del ítem, el texto, el contador y "Listo".
  Se guarda en el borrador mientras se escribe: cerrar con Escape, afuera o "Listo" nunca pierde texto. Las filas no cambian de alto al
  abrirla. El foco vuelve al botón. Una nota de más de 280 rechazada al publicar abre este modal.
- **Deshacer:** historial LIFO genérico en `core/` (lógica pura con tests y un hook), sin nada propio de las builds: cada entrada guarda el
  estado anterior y una descripción; deshacer saca la última. Con tope de 50 entradas. Entradas seguidas con la misma clave se juntan en una
  (escribir una nota es un solo paso).
- **Rehacer:** segunda pila con las mismas reglas; un cambio nuevo la vacía. Botón al lado de "Deshacer" y Ctrl+Shift+Z / Ctrl+Y (Cmd en Mac).
- **Memoria:** 50 entradas como máximo entre las dos pilas; al pasarse se descarta la más vieja. Cada entrada guarda la referencia al borrador
  anterior, nunca una copia profunda: los borradores son inmutables y comparten lo que no cambió. Se libera todo al publicar, descartar,
  vaciar y salir del editor.
- En el editor de builds entra todo cambio de ítems, prioridades, orden, notas y estadísticas principales; el parche y lo marcado sin
  agregar, no. Reemplaza a `UndoRecord` / `applyUndo` y a los avisos por sección: como se deshace en orden, nunca pisa algo posterior.
- "Deshacer" vive en la barra de abajo, siempre a la vista, y dice qué va a deshacer. También Ctrl+Z / Cmd+Z fuera de los campos de
  texto y de los modales. Deshacer hasta el principio deja el borrador sin cambios. Publicar, descartar y vaciar limpian la pila.
- Los otros "deshacer" de la app (copiar set) no se migran en esta historia.

## Log

- L1 (2027-01-01): pedido de arranque del usuario: "si mandale". Antes confirmó las skills de documentación: "como las venias usando esta perfecto".
- L2 (2027-01-01): `design/system.md` es anterior a `web/app/globals.css`; la diferencia son solo animaciones nuevas (`sheet-in`, `orbit-spin`), ningún token cambió. Se diseña con el sistema actual.
- L3 (2027-01-01): T1 lista en `design/builds-seleccion-multiple/`: `01-marcar-y-repartir.html`, `02-tablero-s-a-b.html` y `03-en-la-tarjeta.html`, probados en Chromium a 1440 y 390 px y solo con teclado. Clics para cargar 3 conos y 3 ornamentos con prioridades mezcladas: hoy 12, 01 14, 02 14, 03 8. Recomendación: 03. Para pulir según la elegida: en 03 la tarjeta crece al agregar y mueve a las de abajo; 03 no cambia varias a la vez; en 01 la etiqueta "En la build" queda pegada a la casilla. Los HTML del repo son la fuente (no los guiones de /tmp).
- L4 (2027-01-01): comentario del usuario en el canvas sobre `01-marcar-y-repartir.html` (id jheosq6g, buscador de ornamentos): "capaz lo mejor seria que esto sea un modal ya que al agregar varios la ui va saltando y colocandose mas abajo dependiendo de cuando agregastes". Se aplica a las tres secciones de la 01: el buscador y la bandeja pasan a un modal.
- L5 (2027-01-01): segundo comentario del usuario en el canvas sobre `01-marcar-y-repartir.html` (id k6szktzc, fila de un cono ya cargado, con un dibujo de filas `[⋮⋮] 1. Elemento [▲][▼]`): "Se le podria agregar animaciones para cuando este se mueve de lugar, y tener la posiblidad de arrastrarlo asi arriba o hacia abajo, de otra  manera, algo parecido a ese tipo de estructura. sin perder los elementos actuales". Decide el orquestador para el prototipo, a confirmar por el usuario: arrastrar una fila a la zona de otra prioridad le cambia la prioridad (hoy las flechas solo mueven dentro de la misma).
- L6 (2027-01-01): aclaración del usuario sobre L4: "en el otro comentario que te hice sobre los conos,reliquias y ornamentos. es para los 3 para que sea mas natural y no haya tanto scroll en pantalla." El modal va en las tres secciones y la página tiene que quedar más corta.
- L7 (2027-01-01): el usuario corrige la lectura de L6: "a lo que iba perdoname que me expreso mal, que con los modales se va a reducir bastante el tener que scrolear cuando se cambia algo desde ese menu." El menor scroll es la consecuencia del modal, no un pedido de compactar las filas ni las notas.
- L8 (2027-01-01): L4 y L5 aplicados en `01-marcar-y-repartir.html`: modal para agregar en las tres secciones y filas con manija, número, arrastre (también entre prioridades) y animación; comprobado en Chromium con mouse, táctil emulado y teclado. El orquestador reserva el lugar de la etiqueta en las tarjetas del modal, para que marcar no corra a las demás. Clics de la tarea principal en la 01: 14 en escritorio y 16 en móvil (hoy 12).
- L9 (2027-01-01): el usuario aprobó el prototipo al mandar a implementar `design/builds-seleccion-multiple/01-marcar-y-repartir.html` desde el canvas; 02 y 03 quedan como alternativas. No pidió cambios: arrastrar entre prioridades la cambia, y no se suma S/A/B en cada tarjeta del modal.
- L10 (2027-01-01): T3 implementada por gentle-ai-worker (sin commit). Lint, tsc y web 2161 en verde. El orquestador pide corregir antes de verificar: la nota quedó siempre abierta y el prototipo aprobado la muestra plegada (texto en una línea y botón "Nota" / "Editar nota"). L7 hablaba de no compactar más el prototipo, no de apartarse de él.
- L11 (2027-01-01): notas plegadas como el prototipo; una nota de más de 280 se señala plegada y, al rechazarse la publicación, se abre con el foco. El orquestador suma a la barra "· N de 30 recomendaciones". Diferencias aceptadas con el prototipo: sin el resumen del encabezado (medidor y cuentas por sección), sin estrellas ni vía bajo el nombre (el catálogo del panel no las trae), íconos reales, y el lugar donde cae la fila lo marca el puntero. Publicar se frena con ítems marcados sin agregar, como en el prototipo.
- L12 (2027-01-01): T3 verificada por gentle-ai-verify en Chromium (1440 y 390 px, mouse, táctil emulado y teclado): sin graves; lo publicado coincide siempre con la pantalla y no se pierden notas. Corregido por el orquestador: (1) deshacer un "quitar" con ítems marcados podía pasar de 30 y el error quedaba tapado por el modal: ahora el modal dice por cuántos te pasaste y frena "Agregar" (con test); (2) otro dedo que se levanta ya no libera el arrastre en curso; (3) dos mensajes a voseo; se quita `isFull`, sin uso. Estos tres arreglos no se volvieron a probar en navegador. Sin probar en navegador: tier list, resúmenes y copiar set (revisados por diff), y la app real.
- L13 (2027-01-01): prueba manual del usuario sobre T3. Bien: marcas que se conservan al salir y volver, arrastre y animación, notas al mover, cambio de varios, aviso al publicar con marcas, publicar conos (Rin Tohsaka) y que Mis personajes los tome como recomendados. Pide S7, S8 (pregunta la opinión del orquestador: de acuerdo) y S9. El orquestador decide para S9: un solo "Deshacer" en la barra, sin rehacer, y no migrar otras pantallas todavía.
- L14 (2027-01-01): el usuario propone usar una librería para "deshacer y rehacer" y "no complicar la logica e intentar reinventar la rueda". Comparadas zundo + zustand, use-undo y use-travel (npm, 2027-01-01): ninguna de las revisadas cubre descripciones, juntar la escritura de una nota ni publicar mientras se edita, y todas piden ser dueñas del borrador. Elige el módulo propio: "La primera esta bien pero como vas a manejar la memoria, debemos plantear un limite a este deshacer si no ocupara mucho espacio en RAM". Se suma rehacer (reemplaza lo decidido en L13) y el tope de memoria.
- L15 (2027-01-01): T5 implementada por gentle-ai-worker: tarjetas de 88 px en todo el catálogo, nota en un mini modal (`NoteDialog`) y deshacer/rehacer con `core/utils/history.ts` y `core/hooks/useHistory.ts`. Memoria medida en Node con una build llena (30 notas de 280): unos 34 KB para 50 pasos, contra 689 KB si se copiara todo. Lint, tsc y web 2218 en verde. Falta gentle-ai-verify y la prueba manual.
- L16 (2027-01-01): prueba manual del usuario sobre T5, los cinco puntos bien: tarjetas uniformes, nota en el modal que se conserva con Escape o clic afuera ("me gusta que lo hayas colocado como una descripcion debajo del nombre del item"), deshacer y rehacer con botones y atajos, rehacer se apaga con un cambio nuevo, y la pila queda vacía al publicar. Falta el resultado de gentle-ai-verify.
- L17 (2027-01-01): estado para retomar, a pedido del usuario ("anota las coass que tengo 99% no le va a dar al verificador"). T5 está implementada y aprobada por el usuario en su prueba manual, **sin commit**. gentle-ai-verify quedó corriendo (tarea mydxxx4f-f-vdt5); si no llegó su resultado, volver a lanzarlo con estos puntos: (1) secuencias mezcladas de deshacer y rehacer comparando el cuerpo que se publicaría; (2) editar, deshacer y rehacer mientras se publica, con éxito, error y conflicto de versión, sobre todo deshacer más atrás de lo enviado; (3) pilas vacías al publicar, descartar, vaciar y cambiar de personaje; (4) deshacer con ítems marcados y el tope de 30; (5) tier list, resúmenes y copiar set montados en el navegador. Después: commits de T5, T4 (revisión final y PR a `desarrollo`), y luego US-27 y US-28, con prototipo primero. Ideas sin decidir: usar el historial en la tier list y en copiar set; mostrar estrellas y vía en el panel.

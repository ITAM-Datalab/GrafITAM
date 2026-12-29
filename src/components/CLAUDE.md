# Componentes (`src/components/`)

## `CourseNode.tsx`

Nodo del grafo. Recibe `data.course: Course` vía ReactFlow y suscribe al store para leer `userState` y `validationErrors`.

### Estados visuales (prioridad de arriba a abajo)

| Estado | Fondo | Borde | Color texto |
|--------|-------|-------|-------------|
| Error topológico | #FCFAF8 | 2px dashed #8C5E58 | #8C5E58 |
| Aprobada | #1E5E4B | none | #FCFAF8 |
| Llevando | #FCFAF8 | 2px solid #5762D5 | #5762D5 |
| Planeada | #FCFAF8 | 2px solid #8C5E58 | #8C5E58 |
| Disponible | #FCFAF8 | 2px solid #22C55E | #15803D |
| Disponible si pasas | #FCFAF8 | 2px dashed #22C55E | #15803D |
| Normal | #FCFAF8 | 1px solid #8CA699 | #0D3B2E |

El error se activa cuando `validationErrors` contiene una entrada con `courseId === course.id`. "Disponible" se activa cuando `showAvailable` (store) está prendido, la materia no tiene ninguna marca, y todos sus prerreqs están aprobados. "Disponible si pasas" es el mismo caso cuando todos los prerreqs están aprobados o Llevando (y al menos uno Llevando).

> ⚠️ Nota: `validateTopology` no filtra por `aprobada` en el código real (ver `src/algorithms/CLAUDE.md`), así que en teoría el error topológico podría coexistir con "aprobada" — esta tabla asume prioridad de renderizado, no exclusión garantizada por los datos.

### Layout del nodo

- Ancho fijo: 188 px (mismo en cualquier viewport — lo que cambia con el tamaño de pantalla es el zoom de `fitView` en `FlowCanvas.tsx`, no el nodo)
- Fila 1: código (`font-mono`, 9 px desktop / 10 px por debajo de `md:`, `opacity-50`)
- Fila 2: nombre (11 px desktop / 13 px por debajo de `md:`, `font-semibold`)
- Fila 3: créditos + semestre planeado (10 px desktop / 11 px por debajo de `md:`, `opacity-50`)
- Fila 4: botones `[✓]` `[◐]` `[→]` (Aprobada / Llevando / Planeada; solo el activo muestra su nombre, los otros quedan en icono con `title`/`aria-label`) (9 px/padding 2px desktop, 11 px/padding 4px por debajo de `md:` — más grandes para tap en móvil; ya que el nodo vive dentro del zoom automático de ReactFlow, un tamaño de fuente más grande en "espacio de canvas" sí se traduce en texto más legible una vez aplicado el zoom-out en pantallas chicas)

Semestre mostrado: `semestrePlaneado ?? course.semestre` — refleja replanificación del usuario.

> En móvil (< 768 px) el estado visual lo calcula `computeCourseState` (`src/algorithms/courseStatus.ts`), compartido con la lista por semestre (`src/components/mobile/`, ver su `CLAUDE.md`); `CourseNode` solo aporta los selectores por materia.

## `FlowCanvas.tsx`

Wrapper de `<ReactFlow>`. Todo el cálculo de nodes/edges ocurre en `useMemo` para evitar re-renders.

- **Nodes**: uno por cada `Course` en `planData`.
- **Edges**: `prereqEdge` por cada `(prereqId → courseId)` presente; `coreqEdge` por cada par de `coreqGroup` (solo renderiza `id < partnerId` para evitar duplicados); `errorEdge` cuando la clave `prereqId__courseId` está en `errorSet`. Los ids se construyen con `prereqEdgeId`/`coreqEdgeId` (`src/algorithms/graphHighlight.ts`), única fuente de verdad del formato — no se arman como template literal inline en ningún otro lugar.
- **`markerEnd` dinámico por edge**: cada edge declara su propio marcador (no hay `defaultEdgeOptions` global) — `MarkerType.ArrowClosed` con color verde/gris según `aprobada` del source para prereq, o `'error-marker'` (id del `<marker>` custom montado por `EdgeMarkers.tsx`) para errorEdge. Antes había un solo color fijo para todas las flechas, que no coincidía con el stroke de la línea.
- **Layout**: `computeGridLayout(rawNodes, userSemesters)` — recalcula posiciones cuando cambia `planData` o `userState`.
- **Tooltip on-hover** (los datos salen de `courseRelations`, compartida con la hoja de materia móvil): al pasar el mouse sobre un nodo (delay 800ms) muestra sus prerreqs, coreqs, y "Desbloquea" (materias cuyo `prerreqs` incluye directamente a esta — no transitivo). Se posiciona en un `useLayoutEffect` con `tooltipPosition` (`src/algorithms/tooltipPosition.ts`), que lo voltea y acota para que no se salga de la ventana (issue #33). Trae la pista "Haz clic para dejar fija su cadena" y no sale mientras hay una materia fijada.
- **Hover-highlight transitivo**: `computeHoverHighlight` (`src/algorithms/graphHighlight.ts`) calcula, sobre el nodo con hover, la cadena completa de ancestros (prerreqs de prerreqs...) y descendientes (todo lo que esa materia eventualmente desbloquea) en ambas direcciones, más sus coreqs directos — `displayNodes`/`displayEdges` atenúan (`NODE_DIM_OPACITY`/`EDGE_DIM_OPACITY`) todo lo que quede fuera de ese set. Los edges se marcan durante el mismo recorrido BFS/DFS (no por chequeo posterior de "¿ambos extremos están en el set?"), para no resaltar una arista coincidental entre dos nodos que están en el set por razones distintas.
- **Materia fijada (`pinnedId`)**: clic (o toque en celular) en una tarjeta la fija; el resaltado usa `focusId = pinnedId ?? hoveredNodeId` (la fijada manda: mientras haya una, el hover no cambia nada) y atenúa más fuerte (`PINNED_NODE_DIM_OPACITY` 0.3 / `PINNED_EDGE_DIM_OPACITY` 0.15) porque el alumno está estudiando esa cadena a propósito. La tarjeta fijada lleva `className: 'is-pinned'` (anillo coral en `index.css`) y se abre `CoursePanel` dentro de un `<Panel position="top-right" className="course-panel">` de ReactFlow (en celular, `index.css` lo manda abajo a todo el ancho para no tapar la cadena). Se suelta con clic en la misma tarjeta, en el fondo (`onPaneClick`), en la ✕ del recuadro, con Esc o al cambiar de plan. En el celular no se fija: con `onCourseSelect`, tocar abre `CourseSheet` (ver `src/components/mobile/CLAUDE.md`). Los clics en los botones "Aprobada"/"Planeada" de la tarjeta no fijan (ya hacen `stopPropagation`, y `handleNodeClick` además ignora clics dentro de un `<button>`). Elegir una materia en el recuadro (`handlePanelSelect`) la fija y centra el plan en ella con `setCenter` (zoom mínimo `FOCUS_MIN_ZOOM` 0.75). Analytics: `/plan/pin-course`. Idea tomada del trabajo de Ángel (rama `angelfrias`, M9), rehecha sobre el diseño nuevo.
- **Encabezados de semestre**: un nodo `semesterHeader` (`SemesterHeader.tsx`) por columna, en `columnX(semestre)`/`SEMESTER_HEADER_Y` (`dagreLayout.ts`), con los datos de `groupBySemester` — viven dentro del lienzo para moverse y hacer zoom con las tarjetas; `selectable/draggable/focusable: false`, y los handlers de hover/clic los ignoran (`node.type !== 'courseNode'`). Nunca se atenúan. Idea de Ángel (M10).
- **Sin minimapa** (se quitó junto con los encabezados, también idea de Ángel: un alumno entrevistado no lo usaba y los encabezados ya ubican). Quedan los `Controls` (+, −, ajustar, candado).
- `nodesDraggable={false}`: posiciones fijas por columna de semestre.
- `fitView` con `padding: 0.15` al montar.
- **Zoom con rueda y touchpad propio** (no el de ReactFlow): un listener `wheel` en el `<div>` contenedor (`wrapperRef`, fase de captura, `passive: false`) calcula el zoom con `wheelZoomFactor`/`zoomAroundPoint` (`src/algorithms/wheelZoom.ts`), lo aplica con `setViewport` de la instancia guardada en `onInit` (`flowRef`), y hace `stopPropagation` para que d3-zoom no sume el suyo. Límites `MIN_ZOOM`/`MAX_ZOOM` (0.1-2, los mismos que se pasan a `<ReactFlow>`). Se dejan pasar sin tocar los eventos solo horizontales (`deltaY === 0`) y los que caen sobre el minimapa o los botones (`.react-flow__panel`). Arrastrar, doble clic y los botones +/− siguen siendo los de ReactFlow.
- Fondo: el canvas de ReactFlow sigue transparente (`index.css`), pero ahora deja ver el `bg-canvas` liso de la app + la cuadrícula de puntos de `<Background>` — la ilustración lobo/gato que antes iba fija detrás del grafo se movió a `WelcomeScreen.tsx` (competía con las tarjetas y camuflaba las aprobadas).

## `SemesterHeader.tsx`

Nodo de ReactFlow (tipo `semesterHeader`) arriba de cada columna del grafo: "Semestre 3" en serif + "7 materias · 41 cr." en `text-muted`, con raya coral abajo, mismo ancho que una tarjeta (`NODE_WIDTH`). Tamaños grandes a propósito (34 px / 16 px en coordenadas del grafo): con el plan completo a la vista el zoom ronda 0.4-0.5 y el encabezado debe leerse aunque las tarjetas no. Cuenta lo que se dibuja debajo (`groupBySemester` usa el mismo `userSemesters` que el layout), así que la suma de los encabezados es igual al total de la barra de créditos de `PlanToolbar`.

## `CoursePanel.tsx`

Recuadro de la materia fijada en el plan (ver "Materia fijada" en `FlowCanvas.tsx`). Estilo `popover` del rediseño: clave · créditos · semestre (mono), nombre en serif, una píldora de estado (Aprobada en `itam-core`, Llevando en `llevando`, Planeada en `alert-rust` — los mismos colores que la tarjeta —, "Ya la puedes cursar" si todos sus prerrequisitos directos están aprobados, o "Te faltan N prerrequisitos"), y tres listas: **Necesitas antes** (`prerreqs`, más los `danglingPrerreqs` como "no aparece en este plan" para no decir "No tiene prerrequisitos" cuando sí los tiene fuera del plan), **Se lleva junto con** (`coreqGroup`, solo si hay) y **Desbloquea** (dependientes directos, de `buildDependentsIndex`). Cada materia de las listas es un botón (✓ si está aprobada) que llama `onSelect` → se fija esa y el plan se centra en ella. La nota final cambia según el tamaño: "Toca el fondo o la ✕" en celular, "Haz clic en el fondo o presiona Esc" en escritorio.

## `PlanSelector.tsx`

Chip del plan activo en el encabezado de `App.tsx` (nombre legible de la carrera vía `programNames` + `{programa}-{letra} · área · generación corta`). `shortGeneration()` (exportada) acorta el texto de `planGenerations` ("Para Alumnos que Ingresan a Partir de Primavera 2021" → "Desde Primavera 2021"; "...de Verano 2019 a Primavera 2021" → "Verano 2019 – Primavera 2021"). Al hacer clic abre un `Popover` (`ui/Popover.tsx`) con:

- **`PlanPicker.tsx`**: píldoras de área + los dos buscadores ("Carrera" y "Plan conjunto"). Es el mismo contenido que abre `MobileHeader` a pantalla completa en el celular; el título del plan ("Economía", "Área: Finanzas · ECO-I · …") sale de `src/data/planTitle.ts`, también compartido.
- Ya no hay `<select>` de programa/generación/área: el buscador acepta el código ("CDA-B").
- `buildPlanFilename`/`parseFilename` (`src/data/loader.ts`) siguen siendo la única fuente para armar/leer el filename.
- Prop `onPlanSelected` — `App.tsx` la usa para saltar a la pestaña "Plan de estudios" cada vez que se carga un plan desde aquí.
- **Áreas de concentración**: el chip dice "Área: Finanzas · ECO-I · Desde Verano 2024" (área primero, para que siempre quede claro). Si el plan activo tiene áreas, el panel abre con "Tu área de concentración": una píldora por área (la actual en coral) que cambia de área con un clic (`trackEvent('/plan/area-change', ...)`), más la nota de semestres compartidos. Los nombres de área se muestran con `areaDisplayName` (acentos y conectores en minúscula: "Política Económica", "Economía y Derecho"); el label crudo sin acentos sigue siendo el que se pasa a `buildPlanFilename`.
- Todas las cargas de plan desde aquí (y desde `WelcomeScreen`) usan **`switchPlan`** del store, no `loadPlan`: si solo cambia el área (mismo programa + letra) se conserva lo ya marcado.

El progreso de créditos, "Disponibles" y "Reiniciar" ya **no** viven aquí — se movieron a `PlanToolbar.tsx`.

## `PlanToolbar.tsx`

Barra bajo el encabezado, solo en la pestaña "Plan de estudios" (`App.tsx`):

- **Barra de progreso de créditos** (`aprobados / total · %`, `computeCreditProgress`), más `· +N llevando`, que no suma al porcentaje.
- **Botón "Aprobar las que llevo"**: visible solo si hay materias en Llevando; pide `window.confirm` y llama `approveLlevando()`.
- **Switch "Resaltar las que ya puedo cursar"** — antes botón "Disponibles"; mismo `showAvailable`/`toggleShowAvailable()` del store (ver estado "Disponible" en `CourseNode.tsx` arriba).
- **Botón coral "Armar mi horario (N) →"** cuando hay materias `planeada` (N = cuántas) → `onGoToSchedule` (pestaña "Planear horario"). Es el puente explícito entre las dos pestañas; con N = 0 en su lugar se muestra la pista "Marca con → Planeada lo que llevarás este semestre".
- Menú "⋯" con **"Reiniciar plan"** (`resetPlan()`), ahora con `window.confirm` previo (antes era un link sin confirmación).
- **Capas (bug corregido)**: la barra lleva `relative z-20` y el `<header>` de `App.tsx` `relative z-30`. El `backdrop-blur` de la barra crea su propio stacking context; sin z-index, el canvas de ReactFlow (que viene después en el DOM y tiene `z-index: 0` posicionado) se pintaba **encima** del menú "⋯" aunque el menú se viera por delante, y el clic en "Reiniciar plan" caía en `react-flow__pane` (arrastraba el grafo en vez de reiniciar). Cualquier panel flotante nuevo que se abra sobre el grafo debe colgar de un contenedor con z-index mayor que `<main>`.

## `WelcomeScreen.tsx`

Pantalla de entrada (tab `'welcome'` de `App.tsx`): es el tab inicial cuando no hay `activePlan` persistido; un alumno que regresa con plan guardado entra directo a "Plan de estudios". También se llega con clic en el logo. Título en serif, **dos** `PlanSearchBar size="lg"` lado a lado ("Carrera" · una sola licenciatura, `kind="individual"`; "Plan conjunto" · dos licenciaturas a la vez, `kind="conjunto"`; en móvil uno arriba del otro), la ilustración `src/assets/bg-desktop.png` (el lobo/gato que antes era fondo fijo de toda la app — ya no va detrás del grafo ni del calendario) y 3 tarjetas de pasos. Al elegir plan: `switchPlan(...)` + `onPlanSelected()` → pestaña "Plan de estudios".

## `ResumeNotice.tsx`

Aviso flotante "Retomamos donde lo dejaste" (abajo a la derecha en escritorio, ancho completo abajo en móvil, `fixed z-50`, arriba de la barra de navegación). Existe porque el avance se rehidrata de LocalStorage sin que el alumno lo note: quien regresaba veía materias y grupos ya elegidos de otra visita y podía armar un horario encima sin entender de dónde salían.

- **Cuándo aparece**: una vez por carga de página, solo si al arrancar ya había `activePlan` persistido (se decide en el `useState` inicial con `useCurriculumStore.getState()`, así que nunca aparece después de elegir plan en la misma visita, ni a un alumno nuevo).
- **Qué dice**: plan (nombre + "Área: …" + clave), materias aprobadas/llevando/planeadas (del `userState` ya filtrado al plan) y, si hay grupos elegidos, el horario activo del periodo ("Horario «Opción 1»: 5 materias con grupo elegido (tienes 1 opción más guardada)"). Si existe, la fecha del último cambio (`previousActivityAt` de `src/lib/lastActivity.ts`, formateada "hoy/ayer a las …" o "el 20 de noviembre"); usuarios con datos de antes de esta función no tienen fecha y la frase la omite.
- **Botones**: "Entendido" (solo lo cierra; vuelve a salir la próxima vez que se abra la página) y "Empezar de cero" (`window.confirm` → `clearPlan()` + `clearAllSchedules()` y `onStartOver` → `App.tsx` cambia al tab `'welcome'`): borra **todo** lo guardado (carrera, materias, horarios y materias agregadas de todos los periodos) y deja la página como la de un alumno nuevo; al recargar ya no sale el aviso. Para limpiar marcas conservando la carrera existe "Reiniciar plan" en el menú ⋯ de `PlanToolbar`. Analytics: `/resume/dismiss`, `/resume/reset`.
- `App.tsx` suscribe ambos stores a `touchLastActivity` para registrar la fecha del último cambio.

## `ui/styles.ts` y `ui/Popover.tsx`

Sistema visual del rediseño, basado en `DESIGN.md` (raíz) con el coral `#cc785c` como primario (decisión explícita, aunque la nota de `DESIGN.md` sugería verde ITAM). Los tokens viven en `tailwind.config.js` (`canvas`, `surface-*`, `ink`, `body`, `muted*`, `hairline`, `primary*`, `success`/`warning`/`error`; fuentes `font-serif` = Cormorant Garamond, `font-sans` = Inter, `font-mono` = JetBrains Mono, cargadas desde Google Fonts en `index.html`). Los colores `itam-*`/`base-*`/`alert-rust` originales se conservan porque el grafo (`CourseNode.tsx`, aristas) sigue usándolos sin cambios.

- `styles.ts`: strings de clases compartidas (`btnPrimary`, `btnSecondary`, `btnSecondarySm`, `btnGhost`, `btnIcon`, `input`, `select`, `badge`, `tab`/`tabActive`, `card`, `eyebrow`, `popover`) — usarlas en vez de estilos inline nuevos.
- `Popover.tsx`: panel flotante anclado a un botón (cierra con clic afuera / Escape); `children` es render-prop con `close`. `MenuItem` = ítem de menú estándar (`danger` para acciones destructivas). Usado por el chip del plan y los menús "⋯".
- `Logo.tsx`: "PlanITAM", usado por el encabezado de escritorio y el del celular.
- El azul `llevando` (#5762D5) es un token de `tailwind.config.js`.
- `index.css`: `body` con `bg-canvas text-ink font-sans`; `.font-serif` fuerza `lining-nums` (Cormorant usa números old-style por defecto y el "0" parece una "o"); `.no-scrollbar` para filas con scroll horizontal (pestañas en móvil).

## `PlanSearchBar.tsx`

Buscador de texto libre sobre los 232 `allPlanMetas` (no solo el plan activo) — pensado para encontrar un plan por nombre de carrera en vez de por código de programa (los códigos, ej. `ACT`, `AAC`, son acrónimos opacos sin nombre en ningún dato existente; ver `programNames.ts` en `src/data/CLAUDE.md`). Mismo patrón base que `MateriaSearchBar.tsx` (input controlado + `useMemo` + lista clicable), con dos diferencias necesarias porque aquí se busca texto en español con acentos, no claves ASCII:

**La lógica vive en `searchPlans` (`src/algorithms/planSearch.ts`, puro, con tests)**: `PlanSearchBar` solo pinta. Es la única vía para elegir plan (ya no hay selects ni toggle). Además de nombre/área/generación, el texto indexado incluye el código como `CDA-B` y `CDAB`, así que "CDA-B", "cda b" y "cdab" encuentran el plan. **Un token de una sola letra solo coincide con la letra del plan** ("cda b" no arrastra planes que contengan una b en cualquier parte); los de 2+ caracteres siguen por substring. `fold` se importa de `src/algorithms/materiaSearch.ts` (antes había una copia local).

- **Plegado de acentos** (`fold`, `s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()`): sin esto, escribir "actuaria"/"matematicas" (sin tilde, como teclea la mayoría) no encontraría nada contra "Actuaría"/"Matemáticas". `MateriaSearchBar` no lo necesita porque las claves de materia son ASCII.
- **Grupos OR separados por "y"/"e"/coma, AND de tokens dentro de cada grupo** (`splitGroups`, regex `\s*,\s*|\s+y\s+|\s+e\s+` con `\s+` a ambos lados para no cortar dentro de palabras como "Hoy"): la query se separa primero en grupos (ej. "Economía y Relaciones Internacionales" → `["Economía"]`, `["Relaciones", "Internacionales"]`); dentro de cada grupo, cada palabra debe aparecer en el texto combinado (`programa + letra + área + programNames[programa] + planGenerations["programa-letra"]`) — así "actuaria d" o "ciencia de datos economia" (en cualquier orden, un solo grupo) siguen encontrando resultado igual que antes. Un plan matchea si cumple **al menos un** grupo. Sin separador, `groups.length === 1` y el comportamiento es idéntico al AND simple de siempre.
- **Sin límite de resultados**: se muestran todos los matches, no solo los primeros N — la `<ul>` de resultados ya es `max-h-80 overflow-y-auto` (scrollable), así que truncar no ganaba nada en usabilidad y sí escondía resultados válidos.
- **Orden de resultados por código de plan**: como `allPlanMetas` (`src/data/loader.ts`) ya viene ordenado por `programa → letra → área`, filtrar directo sobre él preserva ese orden — sin round-robin ni diversificación por programa (hubo una versión anterior con ambos que se quitó porque escondía variantes del mismo programa entre sí, ej. `CDA-B`/`CDA-C` quedaban relegados detrás de programas con una sola variante al buscar "Datos"). Con un solo grupo, el resultado es simplemente el filtro en orden de código. Con más de un grupo (query compuesta, ej. "Economía y Relaciones Internacionales"), los planes que matchean **todos** los grupos van primero (ordenados por código); después los que matchean solo parte, también ordenados por código.
- Lista de resultados en `<ul>` con posición `absolute` (no in-flow) — vive dentro de la fila de header de `PlanSelector`; in-flow empujaría el grafo hacia abajo con cada tecleo.
- Cada fila muestra `{programa}-{letra}` (mono) + nombre completo de carrera (semibold) + área si aplica + generación — necesario para distinguir resultados ambiguos como `AAC-D` vs `ACA-A`.
- Sin `autoFocus` en el `<input>`: vive tanto en la `WelcomeScreen` (vista inicial sin plan) como dentro del popover del chip de plan; un `autoFocus` abriría el teclado en móvil en cada carga de la app antes de que el usuario pida buscar algo.
- Prop `size: 'md' | 'lg'` (`'lg'` = input de 56px de la bienvenida) y `placeholder` opcional. La clave del plan en cada resultado lleva `whitespace-nowrap` (antes "CDM-A" se partía en dos renglones).
- **Prop `kind?: 'individual' | 'conjunto'`** (`planKind`, ver `src/data/planKinds.ts`): limita la búsqueda a licenciaturas individuales o a planes conjuntos (`POOL_BY_KIND`); sin `kind` busca en todo. La UI siempre muestra **dos buscadores** ("Carrera" y "Plan conjunto": en `WelcomeScreen` lado a lado, en el chip de `PlanSelector` uno arriba del otro) porque con uno solo cada carrera salía mezclada con sus planes conjuntos (buscar "economía" daba 36 filas). El `aria-label` del input es "Buscar carrera" / "Buscar plan conjunto". Ayudas cruzadas entre los dos buscadores:
  - Sin resultados en este tipo pero sí en el otro → en lugar de "Sin resultados": "No es una carrera individual: hay N planes conjuntos con ese nombre. Búscalo en «Plan conjunto»" (o al revés).
  - En "Carrera", una búsqueda compuesta ("economía y ciencia política") que coincide completa con algún plan conjunto → aviso arriba de los resultados: "¿Buscas el plan conjunto Economía y Ciencia Política? Está en el buscador de «Plan conjunto»" (`jointHint`); los resultados individuales (Economía, Ciencia Política) se siguen mostrando debajo.
- **Una fila por plan, no por área** (`planGroups`): los resultados (`results`, misma búsqueda de siempre sobre `allPlanMetas`) se agrupan por `{programa}-{letra}` conservando su orden. Antes, los 13 planes con área de concentración salían repetidos 3-5 veces casi idénticos ("ECO-I Economía / Finanzas", "ECO-I Economía / Fundamentos"...), lo cual confundía. Cada fila muestra la generación corta (`shortGeneration`). Al hacer clic:
  - Plan sin áreas → `onSelect` directo.
  - Plan con áreas y la búsqueda ya apuntaba a **una sola** (ej. "actuaria seguros"; `matched.length === 1`) → la fila dice "Área de concentración: Seguros" y se elige directo.
  - Plan con áreas en cualquier otro caso → la fila dice "N áreas de concentración →" y abre **`AreaStep`** dentro del mismo panel flotante: "¿Cuál es tu área de concentración?", una nota con `sharedSemestersByPlan` ("Del 1º al 5º semestre las materias son iguales en todas las áreas; cambian a partir del 6º", o una genérica si comparten < 2 semestres), un botón por área (`areaDisplayName`) y **"Todavía no la elijo"**, que carga la primera área de `areasByPlan` y explica que se puede cambiar después sin perder lo marcado (ver `switchPlan` en `src/store/CLAUDE.md`). "← Elegir otra carrera" o teclear de nuevo regresan a la lista. `trackEvent('/plan/area-step', key)` al abrir el paso.

Props: `onSelect(meta: PlanMeta)`. Click en un resultado → `trackEvent('/plan/search-select', ...)`, `onSelect(meta)`, limpia `query`. Prop `inline`: resultados dentro del flujo (hoja del celular) en vez de panel flotante. Los eventos `/plan/search-open`, `/plan/program` y `/plan/select` (de los antiguos selects) ya no se disparan — quiebre de serie en el deploy de ese cambio.

## `edges/edgeGeometry.ts`

Geometría pura (sin React/store), reusada por `PrereqEdge`/`CoreqEdge`. Estilo "vías de tren":

- `computePrereqEdgeGeometry(sourceX, sourceY, targetX, targetY, creditosOrigen, columnGap)`: si source/target comparten fila, path recto; si cruzan filas, ruteo H-V-H con esquinas redondeadas (`CORNER_RADIUS`) por un troncal vertical fijo a la mitad del primer gutter de semestre (`sourceX + columnGap/2` — **simplificación deliberada**: en saltos de más de un semestre no evade columnas intermedias, igual que el bézier anterior). También calcula los "ticks de crédito" (`buildTicks`, densidad `clamp(creditosOrigen, MIN_TICKS=2, MAX_TICKS=9)`, siempre en el primer tramo horizontal, nunca sobre columnas intermedias) y el punto "estación" (círculo en el origen).
- `computeLengthOpacity(length)`: aristas más largas (más semestres de distancia, longitud Manhattan) quedan más tenues (entre `MIN_OPACITY=0.35` y `MAX_OPACITY=0.85`), sin desaparecer del todo.
- `computeCoreqRails(sourceX, sourceY, targetX, targetY)`: "riel doble + durmientes" — dos líneas paralelas offset perpendicular (`RAIL_OFFSET=3px`) al segmento source→target, con travesaños entre ellas cada `SLEEPER_SPACING=14px`.

## `edges/PrereqEdge.tsx`

Usa `computePrereqEdgeGeometry` (créditos del nodo **origen**, i.e. el prerrequisito — no del target). Color del stroke: verde (`#1E5E4B`) si el nodo source tiene `aprobada: true`, gris (`#8CA699`) si no. Renderiza `<BaseEdge>` (el path) + `<circle>` (estación) + un `<line>` por tick, todos con la misma opacidad: `style?.opacity` que llega de `EdgeProps` (multiplicador de hover-dim seteado por `FlowCanvas.tsx`) × `computeLengthOpacity` del propio edge. Dibuja la flecha estándar de ReactFlow en el target (color dinámico, ver `FlowCanvas.tsx` arriba).

## `edges/CoreqEdge.tsx`

Usa `computeCoreqRails`. Renderiza dos `<path>` (rieles, `stroke: #8CA699`, `strokeWidth: 1.5`) + un `<path>` (durmientes, `strokeWidth: 1`) dentro de un `<g>` con la opacidad combinada (`style?.opacity` de hover-dim × `0.5` fijo). No usa `<BaseEdge>`/`getStraightPath` — coreq no es seleccionable/eliminable hoy, no necesita el hit-area que provee `BaseEdge`; si se necesita interacción más adelante, se puede agregar un `<BaseEdge>` extra invisible sin tocar el resto.

## `edges/ErrorEdge.tsx`

Bézier (sin cambio de path). `stroke: #8C5E58`, `strokeWidth: 2.5`, `strokeDasharray: "8 4"`, opacidad `0.9 × style?.opacity` (hover-dim). Indica que la materia target está planeada en un semestre inválido respecto a este prerrequisito. Usa el marcador custom `error-marker` (ver `edges/EdgeMarkers.tsx`) en vez del triángulo estándar.

## `edges/EdgeMarkers.tsx`

Componente sin props, monta un `<svg><defs>` una sola vez (como hermano de `<ReactFlow>` en `FlowCanvas.tsx`) con el `<marker id="error-marker">` custom (círculo + cruz, stroke rust) — los `<marker>` SVG resuelven por id a nivel de documento, no necesitan vivir dentro del mismo `<svg>` que las aristas.

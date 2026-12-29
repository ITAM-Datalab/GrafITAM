# Algoritmos (`src/algorithms/`)

Módulos independientes, todos puros (reciben estado y retornan estado nuevo, sin efectos secundarios). Los primeros seis operan sobre `src/types/curriculum.ts`/`src/types/store.ts` (dominio del plan de estudios); `scheduleOverlap.ts`/`scheduleAssign.ts` operan sobre `src/types/schedule.ts` (dominio de horarios).

## `finals.ts`

Temporada de finales: visibilidad (primer día a `DIAS_DE_GRACIA` después del último), próximo examen, y el prompt para calendario. Recibe `ahora` como hora de pared de Ciudad de México (`ahoraEnMexico`), nunca lee el reloj. El calendario no trae hora de fin: un examen dura `DURACION_HORAS` (3).

## `semestre.ts`

`promptSemestre`: prompt para agregar todo el periodo al calendario. Calcula primera y última fecha de cada clase y las excluidas según el día de la semana; `null` sin calendario capturado o sin grupos.

## `coreqs.ts`

```ts
resolveCoreqGroup(coreqs: string[], allIds: Set<string>): string[]
```

`coreqs` en el JSON fuente ya trae las claves reales de la(s) materia(s) pareja (asignadas por `txt_json.py`, no una bandera genérica — ver `src/data/CLAUDE.md`). Esta función solo descarta referencias a materias que no existen en el plan, mismo patrón que `presentPrerreqs`/`danglingPrerreqs` en `loader.ts`.

Invocado por materia dentro de `loadPlanData`, junto al filtrado de `prerreqs`.

## `dfsApprove.ts`

```ts
approveWithAncestors(courseId: string, planData: PlanData, userState: UserStateMap): UserStateMap
```

DFS iterativo hacia atrás (siguiendo `prerreqs`). Marca `aprobada: true` en `courseId` y en todos sus ancestros transitivos. Retorna un nuevo `UserStateMap` (inmutable — spread en cada entrada modificada).

Usado en `toggleApproval` (camino de aprobar) y en `togglePlanned` (auto-aprobar prerreqs).

## `unapproveDescendants.ts`

```ts
unapproveDescendants(courseId: string, planData: PlanData, userState: UserStateMap): UserStateMap
```

DFS iterativo hacia adelante (siguiendo quién tiene a `courseId` como prerreq). Marca `aprobada: false` en `courseId` y todos sus descendientes transitivos. Retorna nuevo `UserStateMap`.

Usado en `toggleApproval` (camino de desaprobar) y en `togglePlanned` cuando el nodo estaba previamente aprobado.

## `topoValidate.ts`

```ts
validateTopology(planData: PlanData, userState: UserStateMap): ValidationError[]
```

O(V + E). Ignora materias ya `aprobada` (y prerreqs ya `aprobada`) — solo compara pares curso/prereq donde ambos siguen pendientes. Para cada materia pendiente, verifica que su `semestrePlaneado` sea estrictamente mayor al `semestrePlaneado` de cada prerrequisito pendiente. Si no, emite un `ValidationError { courseId, prereqId }`.

Llamado al final de `togglePlanned` y `setPlannedSemester`. Los errores se visualizan con `ErrorEdge` en el grafo.

## `enforceInvariant.ts`

```ts
clearMarksWhereApproved(userState: UserStateMap): UserStateMap
```

Barre todo `userState` y pone `planeada: false` donde `aprobada: true`. Fuente única del invariante "aprobada XOR planeada" — usado en `toggleApproval` (limpia ancestros auto-aprobados por `approveWithAncestors`) y en `togglePlanned` (limpia lo recién auto-aprobado antes de marcar `planeada`).

## `dagreLayout.ts`

```ts
computeGridLayout(nodes: Node[], userSemesters: Record<string, number>): Node[]
```

Grid manual — **no usa dagre en runtime** (el nombre es legado). Columnas = semestres (paso horizontal `NODE_WIDTH(188) + COLUMN_GAP(120) = 308 px`), filas = índice dentro del semestre en orden de aparición (paso vertical `NODE_HEIGHT(112) + NODE_GAP(28) = 140 px`). Retorna los mismos nodos con `position: { x, y }` calculado.

`userSemesters` ya incluye `semestrePlaneado` del usuario, así que el nodo se mueve de columna si fue replanificado.

`COLUMN_GAP` se exporta (a diferencia de las otras constantes) porque `src/components/edges/edgeGeometry.ts` lo reusa para calcular dónde va el troncal del ruteo ortogonal de `PrereqEdge` — única fuente de verdad, evita que el gutter visual y el gutter real del layout diverjan.

## `graphHighlight.ts`

```ts
buildDependentsIndex(planData: PlanData): Record<string, string[]>
computeHoverHighlight(hoveredId: string, planData: PlanData, dependentsIndex: Record<string, string[]>): { nodeIds: Set<string>; edgeIds: Set<string> }
prereqEdgeId(prereqId: string, courseId: string): string   // "${prereqId}__${courseId}"
coreqEdgeId(a: string, b: string): string                   // "coreq__${min}__${max}", estable sin importar orden de argumentos
```

Calcula el resaltado transitivo para el hover del grafo (`FlowCanvas.tsx`): dado un nodo, dos recorridos iterativos independientes — hacia atrás siguiendo `course.prerreqs` (todos los niveles de ancestros) y hacia adelante siguiendo `dependentsIndex` (todos los niveles de descendientes, todo lo que esa materia eventualmente desbloquea) — más los coreqs directos del nodo. Mismo patrón de DFS iterativo (`stack`/`visited`) que `dfsApprove.ts`/`unapproveDescendants.ts`, pero **no los reusa** (esas mutan `userState`; estas son puras y devuelven `Set<string>` de ids). Los edges se agregan al `Set` en el momento exacto en que se descubren durante el recorrido, no por un chequeo posterior de "¿ambos extremos están en `nodeIds`?" — evita marcar una arista coincidental entre dos nodos que terminaron en el set por razones distintas (uno ancestro, otro descendiente, sin relación directa entre sí).

`prereqEdgeId`/`coreqEdgeId` son la única fuente de verdad del formato de id de arista — `FlowCanvas.tsx` los reusa al construir `rawEdges` en vez de duplicar los template literals inline.

## `scheduleOverlap.ts`

```ts
parseHorario(horario: string): { inicio: number; fin: number }   // "09:00-10:30" -> minutos desde medianoche
parseDias(dias: string): string[]                                 // "LU MI VI" -> ["LU","MI","VI"]
groupsOverlap(a: ScheduleGroup, b: ScheduleGroup): boolean
groupByCrn(groups: ScheduleGroup[]): Map<string, ScheduleGroup[]>
groupSessions(rows: ScheduleGroup[]): CrnSession[]   // { horario, dias, salon, profesores: string[] }[]
```

`groupsOverlap` es true si comparten al menos un día Y sus rangos de horas se cruzan (`aInicio < bFin && bInicio < aFin` — un grupo que termina justo cuando otro empieza NO es traslape).

`groupByCrn` junta todas las filas de un mismo CRN (ej. teoría + laboratorio, distinto horario/día) — usado también por `scheduleAssign.ts` para tratarlas como unidad atómica de backtracking, no tocar su contrato. `groupSessions` sub-agrupa las filas de un CRN por `(horario, dias)`: cuando ITACA reporta el mismo CRN/horario/día con varios profesores (team-teaching, ej. `ADM-12302`), esas filas colapsan en una sola sesión con `profesores` unidos — sin esto, `ScheduleTab.tsx`/`ScheduleCalendar.tsx`/`scheduleExport.ts` dibujaban 3 líneas/bloques duplicados en vez de 1.

## `scheduleAssign.ts`

```ts
autoAssignSchedule(groupsByCourse: ScheduleData): SelectedGroups
```

Backtracking con poda: por cada materia prueba cada uno de sus grupos (o la deja fuera), maximizando el número de materias con grupo asignado sin traslapes entre sí. Complejidad exponencial en el peor caso (`~productoria(grupos_i + 1)`), pero trivial para cargas reales de semestre (≤10 materias, pocos grupos c/u). Si hay empate en el máximo de materias asignadas, se queda con la primera combinación encontrada — no hay criterio de desempate adicional (ej. no prioriza cierto profesor u horario).

> ⚠️ Esta función espera recibir **solo** las materias que realmente se van a agendar. `scheduleStore.autoAssign(courseIds)` filtra `groupsByCourse` a `courseIds` (las `plannedCourseIds` del curriculum) antes de llamarla — si se le pasa el `groupsByCourse` completo (todo el periodo scrapeado, ~500 materias) el backtracking se congela.

## `calendarLayout.ts`

```ts
layoutDayBlocks<T>(items: T[], getRange: (item: T) => { inicio: number; fin: number }): Array<{ item: T; left: number; width: number }>
```

Empaquetado de bloques en columnas dentro de un mismo día, estilo Google Calendar: agrupa los items en clusters de traslape mutuo transitivo (sweep ordenado por `inicio`; un item empieza cluster nuevo si `inicio >= clusterEnd` — mismo criterio de "no traslape" que `groupsOverlap`), y dentro de cada cluster asigna columnas por greedy (primera columna cuyo último `fin` sea `<= inicio` del nuevo item). `left`/`width` se regresan como fracción 0-1 del ancho total (`1/numColumnas` del cluster). No implementa el refinamiento de "expandir a espacio libre" (un evento largo con uno corto adentro no recupera ancho fuera de la ventana compartida) — decisión deliberada de alcance, no una limitación técnica.

## `courseMarks.ts`

Transiciones de las marcas Llevando/Planeada: `toggleMark`, `approveUnmarked` (auto-aprobado de prerreqs que se detiene en materias marcadas) y `approveAllLlevando`. Los casos acordados están como tests en `src/store/curriculumStore.test.ts`.

## `tooltipPosition.ts`

`tooltipPosition(cursor, size, viewport)` — coloca el tooltip del grafo junto al cursor, volteándolo y acotándolo para que no se salga de la ventana.

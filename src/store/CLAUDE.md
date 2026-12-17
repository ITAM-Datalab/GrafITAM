# Store (`src/store/`)

Dos stores Zustand independientes, ambos con `persist` middleware:

- **`curriculumStore.ts`** (`useCurriculumStore`) — plan de estudios, key `grafitam-state`. Documentado abajo.
- **`scheduleStore.ts`** (`useScheduleStore`) — horarios/grupos, key `grafitam-schedule`. Ver sección "Schedule store" al final.

Son dominios distintos y no se leen entre sí; `ScheduleTab.tsx` es el único componente que lee de ambos (usa `planeada` de `curriculumStore` para saber qué materias mostrar).

## Tipos (`src/types/`)

### `curriculum.ts`

```ts
RawCourse   // Estructura del JSON fuente (semestre, nombre, creditos, prerreqs, coreqs, estado)
RawPlan     // Record<string, RawCourse>
Course      // Materia enriquecida por el loader (agrega id, danglingPrerreqs, coreqGroup)
PlanData    // Record<string, Course>
PlanMeta    // { filename, program, letter } — metadato de un plan
ProgramIndex // Record<string, string[]> — programa → lista de letras disponibles
```

### `store.ts`

```ts
CourseUserState  // { aprobada, llevando?, planeada, semestrePlaneado }
UserStateMap     // Record<string, CourseUserState>
ValidationError  // { courseId, prereqId }
CurriculumState  // Estado completo + acciones del store, incluye showAvailable: boolean
```

## Persistencia

| Campo | Persiste | Motivo |
|-------|----------|--------|
| `activePlan` | Sí | Filename del plan seleccionado |
| `userState` | Sí | Aprobaciones y semestres planeados por materia |
| `planData` | No | Re-derivado de `activePlan` al hidratar |
| `validationErrors` | No | Recalculado en cada mutación |
| `showAvailable` | No | Preferencia de UI en memoria, se resetea a `false` en cada carga |

Al hidratar desde LocalStorage, `onRehydrateStorage` llama `loadPlan(activePlan, userState)`, pasando el `userState` persistido — esto es lo que hace que las aprobaciones/planeaciones sobrevivan al reload. Sin el segundo argumento la persistencia no tendría efecto real.

## Acciones

### `loadPlan(filename, existingUserState?)`

Carga el JSON con `loadPlanData(filename)`. Si se pasa `existingUserState`, lo preserva por materia (con fallback a `course.semestre`); si no, resetea `userState` a `{}`. Calcula `validationErrors`. Actualiza `activePlan`.

### `toggleShowAvailable()`

Invierte `showAvailable` (no persiste — ver tabla arriba). Controla el resaltado de materias cursables en `CourseNode.tsx` (estado "Disponible").

### `toggleApproval(courseId)`

- Si ya aprobada → desaprueba el nodo y sus `coreqGroup` partners (sin cascada a dependientes).
- Si no aprobada → `approveWithAncestors(courseId, ...)` (aprueba el nodo y sus prerreqs transitivos).
- Al aprobar, limpia `planeada` y `llevando` en todo lo que quedó `aprobada: true` (incluye ancestros auto-aprobados por `approveWithAncestors`, también los que estaban Llevando o Planeados) vía `clearMarksWhereApproved` (`src/algorithms/enforceInvariant.ts`).

### `togglePlanned(courseId)` / `toggleLlevando(courseId)`

Ambas delegan a `toggleMark` (`src/algorithms/courseMarks.ts`):

- Si ya tiene esa marca → la quita, sin cascada.
- Si no:
  1. Si estaba aprobada → `unapproveDescendants`.
  2. `approveUnmarked` sobre los prerreqs de la materia y de sus `coreqGroup` partners: auto-aprueba ancestros **deteniéndose en lo que esté Llevando o Planeado**. Esto permite tener I Llevando + II Planeada, o I y II Planeadas a la vez (solicitud de prerrequisitos).
  3. Pone la marca (y quita la otra) en `courseId` y en sus `coreqGroup` partners.
- Después se recalcula `validationErrors`.

### `approveLlevando()`

Pasa a Aprobada exactamente las materias en Llevando. No arrastra prerrequisitos a propósito: uno reprobado (Planeado o sin marca) no debe aprobarse por detrás.

### `setPlannedSemester(courseId, sem)`

Actualiza `semestrePlaneado` en `userState[courseId]` y llama `validateTopology`.

### `resetPlan()`

Limpia `userState`, recarga `planData` del mismo `activePlan`.

## Invariante principal

Una materia tiene **a lo más una** marca entre `aprobada`, `llevando` y `planeada`. `loadPlan` copia cada campo por nombre: un campo nuevo en `CourseUserState` que no se agregue ahí se pierde en cada recarga.

---

## Schedule store (`scheduleStore.ts`)

Tipos en `src/types/schedule.ts`: `ScheduleGroup` (un grupo/CRN de una materia — ver `src/components/schedule/CLAUDE.md` para el schema completo y de dónde sale el dato ahora, vía `horarios_scraper.py`), `ScheduleData = Record<courseId, ScheduleGroup[]>`, `SelectedGroups = Record<courseId, crn>`, `HorarioPeriodo` (metadato de un periodo scrapeado), `SavedSchedule` (`{ id, name, kind?, selectedGroups }` — un horario guardado con nombre, ej. "Opción A"; `kind: 'llevando'` es la pestaña fija "Llevando", siempre primera de cada periodo, que no se renombra, duplica ni borra).

`groupsByCourse` ya **no** se llena a mano — se deriva de los JSON bundleados en `jsonHorarios/` vía `loadHorariosForPeriodo` (`src/data/horariosLoader.ts`), según el periodo seleccionado.

### Horarios múltiples por periodo

`schedulesByPeriodo: Record<periodoSlug, SavedSchedule[]>` + `activeScheduleIdByPeriodo: Record<periodoSlug, id>` son la fuente de verdad — permiten guardar varias combinaciones con nombre por periodo (útil cuando un grupo se cierra y hay que rearmar sin perder la opción anterior). `selectedGroups` se mantiene como **espejo de conveniencia** del horario activo del periodo actual, para que `ScheduleTab.tsx`/`ScheduleCalendar.tsx` lo sigan leyendo sin cambios — todas las acciones que lo modifican (`selectGroup`, `clearGroup`, `autoAssign`, `resetSchedule`) escriben primero en `schedulesByPeriodo[periodo]` vía el helper interno `writeActiveSelectedGroups` (closure local en el store, no expuesto en `ScheduleState`) y luego actualizan el espejo.

`ensureSchedules(...)` (función pura fuera del store) garantiza que todo periodo tenga la pestaña **Llevando** primero (también migra estados guardados antes de que existiera) y **al menos una Opción** ("Opción A" por defecto), con un activo válido (por defecto la primera Opción) — se llama en `setPeriodo` y en `onRehydrateStorage`, así que un usuario que nunca toca la multi-selección no nota diferencia con el comportamiento anterior.

### Persistencia (`partialize`)

Persisten `selectedPeriodo`, `defaultPeriodoVisto`, `schedulesByPeriodo` y `activeScheduleIdByPeriodo` — `groupsByCourse` y `selectedGroups` quedan fuera (derivados: el primero de `selectedPeriodo` vía `loadHorariosForPeriodo`, el segundo del horario activo). Al hidratar, `onRehydrateStorage` recalcula ambos con `ensureSchedules` + `loadHorariosForPeriodo(selectedPeriodo)`; el periodo inicial sale de `resolvePeriodoInicial` (`src/algorithms/periodoInicial.ts`): respeta el persistido, salvo que ya no exista o que el default haya cambiado desde la última visita (se publicó un periodo nuevo), en cuyo caso usa `defaultPeriodoSlug()`.

### Acciones

- `setPeriodo(slug)` — cambia de periodo: recarga `groupsByCourse` desde `jsonHorarios/{slug}.json` y carga `selectedGroups` del horario activo **de ese periodo** (cada periodo tiene sus propios horarios guardados, no se pisan entre sí).
- `selectGroup(courseId, crn)` / `clearGroup(courseId)` — el usuario elige a mano qué grupo llevar por materia, sobre el horario activo.
- `autoAssign(courseIds)` — corre `autoAssignSchedule` (`src/algorithms/scheduleAssign.ts`) sobre el subconjunto de `groupsByCourse` filtrado a `courseIds` y **reemplaza** el `selectedGroups` del horario activo con el resultado. Ver nota de `scheduleAssign.ts` en `src/algorithms/CLAUDE.md` sobre por qué `courseIds` es obligatorio.
- `resetSchedule()` — limpia el `selectedGroups` del horario activo (no toca `groupsByCourse` ni otros horarios guardados).
- `clearPeriodoSchedule()` — resetea **todo** el periodo activo: reemplaza las Opciones de `schedulesByPeriodo[periodo]` por una sola vacía ("Opción A"), la vuelve activa, y vacía `manualCourseIdsByPeriodo[periodo]`. **No toca Llevando** ni `manualLlevandoIdsByPeriodo`. No toca otros periodos. Pensado como "empezar de cero" manual, ya que cambiar de plan en `curriculumStore` nunca dispara esto (dominios independientes, ver arriba).
- `createSchedule(name?)` — agrega un `SavedSchedule` vacío al periodo actual y lo vuelve activo.
- `renameSchedule(id, name)` / `deleteSchedule(id)` — `deleteSchedule` es no-op si es el último horario del periodo (siempre debe quedar al menos uno).
- `duplicateSchedule(id, newName?)` — clona un horario existente (incluye su `selectedGroups`) como uno nuevo activo; pensado como respaldo antes de intentar inscribirse.
- `setActiveSchedule(id)` — cambia cuál horario del periodo actual se está editando/viendo.

### Materias agregadas por búsqueda (optativas fuera del plan)

`copyToLlevando(sourceId, planCourseIds)` copia los grupos elegidos de una Opción a Llevando (`computeEnrollment`, `src/algorithms/enrollment.ts`): conserva lo que Llevando ya tenía, reemplaza solo lo que coincide y pasa las materias fuera del plan a `manualLlevandoIdsByPeriodo`. La Opción no cambia; marcar las materias como Llevando lo orquesta `ScheduleTab.tsx` con `markLlevando` de `curriculumStore` (los stores no se leen entre sí).

`manualLlevandoIdsByPeriodo` es la lista de buscadas de la pestaña Llevando; `addManualCourse`/`removeManualCourse` escriben en la de la pestaña activa. `manualCourseIdsByPeriodo: Record<periodoSlug, string[]>` (persiste, sin invariante que reparar en `onRehydrateStorage` a diferencia de `schedulesByPeriodo` — una lista vacía es válida). Guarda claves de materias que el usuario agregó a mano vía `MateriaSearchBar.tsx` (típicamente optativas, que `jsonPEs/` no incluye — ver `src/components/schedule/CLAUDE.md`), separado de `plannedCourseIds` porque esas materias no viven en `useCurriculumStore`.

- `addManualCourse(courseId)` — agrega la clave al periodo actual (no-op si ya está trackeada).
- `removeManualCourse(courseId)` — la quita **y** llama a `clearGroup(courseId)` — si no se limpia la selección, `selectedGroupObjects` la seguiría mostrando en el calendario aunque ya no esté en la lista del sidebar, porque `groupsByCourse` sigue teniendo esa materia (trae todo el catálogo del periodo, no solo lo trackeado).

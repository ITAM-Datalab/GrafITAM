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
CourseUserState  // { aprobada, llevando?, planeada, semestrePlaneado, planeadaEn? }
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

### `switchPlan(filename)`

La vía de la UI para elegir plan (`PlanSelector.tsx`, `WelcomeScreen.tsx`). Si el plan nuevo es del mismo programa + letra que el activo (es decir, solo cambia el **área de concentración**), llama `loadPlan(filename, userState)` y conserva el avance: las materias comunes a ambas áreas (en ECO/ACT/EDF, los primeros 4-5 semestres — ver `sharedSemestersByPlan` en `src/data/CLAUDE.md`) mantienen aprobada/planeada; las exclusivas del área anterior se descartan porque no existen en el `planData` nuevo. Si es otro programa o generación, `loadPlan(filename)` sin estado (empieza de cero, como antes). Antes, cambiar de área desde el tercer `<select>` borraba todo lo marcado.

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

### `clearPlan()`

Olvida el plan elegido y todo el avance: `activePlan: null`, `planData: null`, `userState: {}`, `validationErrors: []`, `showAvailable: false` (persistido así, la siguiente visita es la de un alumno nuevo). A diferencia de `resetPlan()`, no conserva la carrera. Lo usa "Empezar de cero" de `ResumeNotice.tsx`.

### `resetPlan()`

Limpia `userState`, recarga `planData` del mismo `activePlan`.

## Invariante principal

Una materia tiene **a lo más una** marca entre `aprobada`, `llevando` y `planeada`. `loadPlan` copia cada campo por nombre: un campo nuevo en `CourseUserState` que no se agregue ahí se pierde en cada recarga.

---

## Schedule store (`scheduleStore.ts`)

Tipos en `src/types/schedule.ts`: `ScheduleGroup` (un grupo/CRN de una materia — ver `src/components/schedule/CLAUDE.md` para el schema completo y de dónde sale el dato ahora, vía `horarios_scraper.py`), `ScheduleData = Record<courseId, ScheduleGroup[]>`, `SelectedGroups = Record<courseId, crn>`, `HorarioPeriodo` (metadato de un periodo scrapeado), `SavedSchedule` (`{ id, name, selectedGroups, handPicked? }` — una Opción guardada con nombre, ej. "Opción 1"; Llevando ya no es un `SavedSchedule`, ver abajo), `ScheduleData = Record<courseId, ScheduleGroup[]>`, `SelectedGroups = Record<courseId, crn>`, `HorarioPeriodo` (metadato de un periodo scrapeado).

`groupsByCourse` ya **no** se llena a mano — se deriva de los JSON bundleados en `jsonHorarios/` vía `loadHorariosForPeriodo` (`src/data/horariosLoader.ts`), según el periodo seleccionado.

### Dos dominios con periodo propio

- **Opciones** (pestaña "Planear Horario"): `selectedPeriodo`, `groupsByCourse`, `schedulesByPeriodo: Record<periodoSlug, SavedSchedule[]>` + `activeScheduleIdByPeriodo` (varias combinaciones con nombre por periodo) y `manualCourseIdsByPeriodo` (buscadas, compartidas entre las Opciones del periodo). `selectedGroups` es un **espejo de conveniencia** de la Opción activa; las acciones que lo modifican (`selectGroup`, `clearGroup`, `autoAssign`, `resetSchedule`) escriben primero en `schedulesByPeriodo` vía `writeActiveSelectedGroups` y luego en el espejo.
- **Llevando** (pestaña "Este semestre"): un solo bloque independiente — `llevandoPeriodo`, `llevandoGroupsByCourse` (derivado, no persiste), `llevandoSelectedGroups`, `llevandoManualIds`. Cambiar el periodo de uno **nunca** mueve el del otro.

`ensureSchedules(...)` (pura, fuera del store) garantiza que todo periodo tenga al menos una Opción ("Opción 1") y un activo válido; se llama en `setPeriodo` y en `onRehydrateStorage`.

**Nombres:** `nextOpcionName(schedules)` = `Opción {máximo existente + 1}` (no la cantidad: borrar la 2 de 3 no debe volver a producir un "Opción 3" duplicado). La primera es "Opción 1".

### Persistencia (`partialize`, `version: 1`)

Persisten `selectedPeriodo`, `defaultPeriodoVisto`, `schedulesByPeriodo`, `activeScheduleIdByPeriodo`, `manualCourseIdsByPeriodo`, `llevandoPeriodo`, `llevandoSelectedGroups`, `llevandoManualIds`, `seenByPeriodo`, `autoPrefs` y `excludedGroupsByPeriodo`. `groupsByCourse`, `selectedGroups` y `llevandoGroupsByCourse` son derivados y se recalculan en `onRehydrateStorage`.

- Periodo de las Opciones: `resolvePeriodoInicial` (`src/algorithms/periodoInicial.ts`) — respeta el persistido salvo que ya no exista o que el default haya cambiado (se publicó un periodo nuevo).
- Periodo de Llevando: es el semestre en curso, así que **no salta** al periodo nuevo; solo se reubica en el default si el guardado ya no existe o nunca se eligió (y entonces sus grupos se descartan).
- **Migración v0 → v1** (`migrateScheduleState`, pura y con tests): antes cada periodo traía su propia pestaña Llevando (`kind: 'llevando'`) y `manualLlevandoIdsByPeriodo`. Ahora queda una sola: la del periodo más reciente con grupos elegidos (si ninguno, el que tenga buscadas; si nada, `null` → default). Las Llevando de los demás periodos se descartan. Las Opciones con nombre por defecto "Opción A/B/…" pasan a "Opción 1/2/…"; los nombres personalizados no se tocan.

### Acciones

- `setPeriodo(slug)` — periodo de las **Opciones**: recarga `groupsByCourse` y el espejo `selectedGroups` con la Opción activa de ese periodo.
- `selectGroup` / `clearGroup` / `resetSchedule` — sobre la Opción activa.
- `autoAssign(courseIds, { fresh? })` — corre `completeSchedule` sobre `courseIds` (obligatorio, ver `src/algorithms/CLAUDE.md`) y reemplaza la selección de la Opción activa. Respeta lo que el alumno eligió a mano (`SavedSchedule.handPicked`, que escribe `selectGroup`: `Record<courseId, crn>` del más viejo al más reciente; cuenta solo si ese CRN sigue siendo el elegido, así "Deshacer" lo recupera solo) y mueve lo que puso el generador únicamente si choca o estorba. `fresh: true` ignora la selección actual ("Rehacer desde cero").
- `restoreSelectedGroups(groups)` — "Deshacer" del aviso de auto-completar.
- `autoPrefs` / `setAutoPrefs(prefs)` — preferencias del auto-completar: `fewerDays`, `noGaps` y `timeRange` (`{ enabled, importance: 0-100 }`; `timeRange` además `start`/`end` en minutos). Al rehidratar se completan con `DEFAULT_AUTO_PREFS`. `prefsToScoring` (`src/algorithms/schedulePrefs.ts`) las convierte en pesos.
- `setExcludedGroups(courseId, crns)` / `includeAllGroups()` — grupos que el alumno no quiere que use el generador (por periodo, compartidos entre sus Opciones). `autoAssign` los filtra con `withoutExcluded`. Quitar el grupo elegido llama `clearGroup`; `selectGroup` de uno quitado lo devuelve.
- `clearPeriodoSchedule()` — deja una sola "Opción 1" vacía en el periodo de las Opciones y vacía sus buscadas y sus grupos quitados. No toca Llevando.
- `clearAllSchedules()` — borra todo (Opciones, Llevando, buscadas, quitados, preferencias y referencias de cambios). Lo usa "Empezar de cero" de `ResumeNotice.tsx` junto con `clearPlan()`.
- `createSchedule(name?)` / `renameSchedule` / `deleteSchedule` (no-op si es la última) / `duplicateSchedule` / `setActiveSchedule`.
- `addManualCourse` / `removeManualCourse` — buscadas de las Opciones (quitar también limpia su grupo, si no `selectedGroupObjects` la seguiría dibujando porque `groupsByCourse` trae todo el catálogo).
- `setPeriodoLlevando(slug)` — cambia el periodo de Llevando; **descarta `llevandoSelectedGroups`** (los CRN no son comparables entre periodos) pero conserva `llevandoManualIds`.
- `selectLlevandoGroup` / `clearLlevandoGroup` / `addLlevandoManual` / `removeLlevandoManual` — equivalentes para Llevando.
- `copyToLlevando(sourceId, planCourseIds)` — "Llevar este horario" (`computeEnrollment`, `src/algorithms/enrollment.ts`). Mismo periodo: fusiona (conserva lo que Llevando tenía, reemplaza solo lo que coincide, las materias fuera del plan pasan a `llevandoManualIds`). **Periodo distinto:** Llevando pasa al periodo de la Opción y se reemplaza por completo. La Opción no cambia; marcar las materias como Llevando lo orquesta `ScheduleTab.tsx` con `markLlevando` de `curriculumStore` (los stores no se leen entre sí).

## `seenByPeriodo` (aviso de cambios)

Persistido. Referencia de cada grupo elegido por periodo; `registrarVistos` corre al crear el store y por `subscribe` cuando cambian las selecciones. Ver `src/components/schedule/CLAUDE.md`.

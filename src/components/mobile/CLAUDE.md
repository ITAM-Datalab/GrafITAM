# Interfaz móvil (`src/components/mobile/`)

Mismo sistema visual que escritorio (`ui/styles.ts`, tokens de `DESIGN.md`).

Todo lo de aquí solo se monta por debajo de `md:` (< 768 px). `App.tsx` decide con `useIsMobile()` (`matchMedia('(max-width: 767px)')`, valor inicial síncrono) y hace **render condicional**, no CSS duplicado: así nunca hay dos `PlanSelector` montados. A partir de `md:` el escritorio queda como estaba.

## Piezas

- `tabs.ts` — tipo `Tab` (`'welcome'` + las cuatro de `NavTab`: `'plan' | 'semestre' | 'horario' | 'manual'`), compartido por `App` y `MobileNav` para evitar import circular.
- `useIsMobile.ts` — hook de detección.
- `BottomSheet.tsx` — hoja inferior reutilizable (fondo oscuro, Escape, `max-h-[85dvh]`, `env(safe-area-inset-bottom)`).
- `MobileHeader.tsx` — una fila: logo (lleva a la bienvenida) + botón con el plan activo y `aprobados / total cr. (pct%)`. Tocarlo abre `PlanPicker` a pantalla completa (áreas y los dos buscadores).
- `MobilePlanView.tsx` — pestaña Plan en móvil: `MobilePlanToolbar` + `PlanList` (por defecto) o `FlowCanvas` + `CourseSheet`. La vista elegida se persiste en `localStorage` (`grafitam-plan-view`). Se monta con `key={activePlan}` para recalcular el semestre abierto al cambiar de plan.
- `MobilePlanToolbar.tsx` — alterna Lista | Grafo y trae "Las que ya puedo cursar" y "Aprobar las que llevo" (en escritorio viven en `PlanToolbar`).
- `PlanList.tsx` — materias por semestre (colapsables; abre el primero con materias sin aprobar, `firstPendingSemester`). Tarjetas con los mismos colores que `CourseNode` (`COURSE_STATE_STYLES`). Cada tarjeta trae los botones ✓ ◐ → (≥ 44 px, solo el activo muestra su nombre, igual que en el nodo del grafo) para marcar sin abrir la hoja; tocar el nombre abre `CourseSheet`.
- `CourseSheet.tsx` — ficha de materia: prerrequisitos con ✓/◐/✗, correquisitos, "desbloquea" y botones Aprobada/Llevando/Planeada (≥ 48 px) que llaman a las mismas acciones del store que el grafo. Reemplaza al tooltip de hover.
- `MobileNav.tsx` — barra inferior Plan · Semestre · Planear · Ayuda · Más. **No es `position: fixed`**: es el último hijo de la columna raíz (`flex-col`), así que no tapa contenido ni hace falta padding en `<main>`.
- `MoreSheet.tsx` — Reportar un problema y Reiniciar plan (con `confirm`).

## Reglas

- La lógica va en `src/algorithms/` con tests (`creditProgress.ts`, `courseStatus.ts`, `courseRelations.ts`, `semesterGroups.ts`); `CourseNode` y el tooltip de `FlowCanvas` usan las mismas funciones, para que lista y grafo no diverjan: los tests corren en `environment: 'node'`, sin jsdom.
- Objetivos táctiles ≥ 48 px en navegación y hojas (40 px en chips).
- Campos de texto a 16 px (`text-base md:text-sm`) o Safari hace zoom al enfocar.
- `ReportIssueModal` es controlable (`open`/`onOpenChange`/`hideTrigger`); sin props se comporta como antes.
- Los eventos `trackEvent('/tab/…')` salen de `selectTab` en `App.tsx` (`TAB_EVENTS`), igual en móvil y escritorio.

## Grafo en móvil (`FlowCanvas onCourseSelect`)

Con la prop `onCourseSelect` (solo la pasa `MobilePlanView`) `FlowCanvas` cambia de modo: tocar un nodo abre `CourseSheet` (sin hover ni tooltip) y el zoom inicial (`onInit`) enfoca 2 semestres desde el primer pendiente **ajustando por ancho**, no por alto (`fitView` por alto dejaba ~0.5 de zoom por las ~8 filas por semestre). Sin la prop, escritorio queda como siempre (`fitView`, hover). Los botones de `Controls` miden 44 px bajo 768 px (`src/index.css`).

# Schedule (`src/components/schedule/`)

Pestaña "Planear horario" — segunda vista de la app (toggle en `App.tsx`, sin react-router). Dominio independiente del plan de estudios: usa `useScheduleStore` (`src/store/scheduleStore.ts`) para los grupos/horarios y solo lee de `useCurriculumStore` la lista de materias `planeada` del plan activo (más las agregadas a mano por búsqueda, que no viven en `useCurriculumStore` — ver `MateriaSearchBar.tsx`). Se llega desde la pestaña o desde el botón "Armar mi horario (N)" de `PlanToolbar.tsx`; recibe `onGoToPlan` para los estados vacíos.

Estilo: tokens de `DESIGN.md` (crema + coral + serif), ver "`ui/styles.ts`" en `src/components/CLAUDE.md`.

## `ScheduleTab.tsx`

Orquesta la pestaña; layout de dos columnas a partir de `md:` (barra lateral `w-[400px]` con su propio scroll + calendario a la derecha con la barra de resumen fija abajo). Por debajo de `md:` un interruptor **"Materias (x/y) | Calendario"** (`mobileView`) muestra una sola de las dos columnas a la vez, en vez de apilarlas.

- `plannedCourseIds` (materias `planeada` del plan) + `manualCourseIds` (agregadas por búsqueda) → `allTrackedCourseIds`, la lista que se dibuja, colorea y exporta. `courseNames`: nombre del plan, o el de ITACA pasado por `toTitleCase` para las agregadas por búsqueda.
- **Barra lateral**: se desliza completa (cabecera y materias juntas); con la cabecera fija, abrir "Preferencias" dejaba la lista de materias sin espacio.
- **Cabecera de la barra lateral**: periodo en serif ("Otoño 2026", `formatPeriodoLabel`) + "Grupos del ITAM al {fecha}" (`scrapedAt` vía `formatScrapedDate`; en la UI se dice "ITAM" y no "ITACA" por decisión de producto, aunque los datos sí vienen del scraper de ITACA) — antes el periodo era invisible cuando solo había uno; el `<select>` de periodo se sigue mostrando solo si `horarioPeriodos.length > 1`. Debajo: `ScheduleOptionsBar`, contador + barra "x de y materias con grupo" (solo cuenta materias que sí tienen grupos este periodo), botón coral **"✦ Auto-completar mi horario"** y `MateriaSearchBar`.
- **Lista de materias**: una `CourseGroupCard` por materia (acordeón). Qué tarjeta está abierta: `openOverride[courseId]` si el usuario la abrió/cerró a mano; si no, **solo la primera materia sin grupo** (`firstUnassigned`) — al elegir un grupo, esa tarjeta se cierra (`openOverride = false`) y se abre sola la siguiente pendiente (flujo guiado, en vez de la lista enorme con todos los grupos abiertos de antes).
- **Vista previa**: `preview` (filas del CRN bajo el mouse/foco en una tarjeta) se pasa a `ScheduleCalendar` como `previewGroups`. El contenedor de la lista además limpia `preview` en `onMouseLeave` — red de seguridad porque una fila que se desmonta al cerrarse su tarjeta no dispara su propio `mouseleave`.
- **Auto-completar** (`runAutoAssign(fresh)`): guarda `selectedGroups` previo, llama `autoAssign(allTrackedCourseIds, { fresh })` del store (que **respeta lo ya elegido** salvo `fresh`, ver `src/store/CLAUDE.md`) y muestra un aviso (`toast`, 8 s) con el resultado ("Se agregaron N materias sin traslapes", "No hay grupos sin traslape para N materias...", "Tu horario ya está completo") y **"Deshacer"** → `restoreSelectedGroups(previous)` (solo si algo cambió). "Rehacer desde cero" (menú ⋯ de `ScheduleOptionsBar`) usa `fresh: true`. **Importante**: pasar explícitamente la lista de materias — sin ella `autoAssignSchedule` correría sobre todo `groupsByCourse` (~500 materias) y se congelaría.
- **Vista del horario** (`calendarView`, estado local, default `'tira'`): encima del horario va "Periodo: {label crudo de ITACA}" (ej. "OTOÑO 2026 LICENCIATURA", igual que en la tira oficial) y un selector **"Como mi tira de materias" | "Calendario"** que alterna entre `ScheduleTira` (default, pedido explícito: que se vea como la tira de materias oficial para que el alumno reconozca cómo le quedará) y `ScheduleCalendar` (bloques). Ambas reciben la misma selección, vista previa y `focusCourse`.
- `focusCourse(courseId)` (clic en un bloque del calendario o en una celda de la tira): abre esa tarjeta, cambia a la vista "Materias" en móvil y hace `scrollIntoView` a `#course-{courseId}`.
- Exportar a Excel (`handleDownload`, `import()` dinámico de `scheduleExport.ts` — `exceljs` pesa ~272 KB gzip, solo se descarga al exportar) vive aquí pero el botón está en `ScheduleSummary`. Exporta **todos** los horarios guardados del periodo (uno por hoja).
- Estados vacíos: sin plan → "Primero, elige tu plan de estudios" + botón; sin materias trackeadas → tarjeta que explica marcar "→ Planeada" + botón "Ir a mi plan de estudios".

## `AutoPrefsPanel.tsx`

Panel plegable "Preferencias del horario" bajo el botón "Auto-completar" (inspirado en otro generador de horarios del ITAM que el equipo revisó). Cerrado muestra un resumen de las activas ("Menos días · Sin horas muertas · 9:00–14:00"). Abierto: una fila por preferencia con checkbox + slider de importancia (10-100, deshabilitado si la preferencia está apagada), selects de hora (7:00-22:00 cada 30 min; el fin siempre ≥ inicio + 1 h) para el rango, y el botón **"Generar horario con estas preferencias"** → `runAutoAssign(true)` de `ScheduleTab` (rehace desde cero, con "Deshacer" en el aviso). Lee/escribe `autoPrefs` del store; "Auto-completar" también usa las preferencias pero sin tocar lo ya elegido.

De las opciones del otro generador quedaron fuera, a propósito: **"Mismo grupo teoría y lab"** (ya se cumple siempre: en los datos de ITACA la teoría y el laboratorio de un grupo comparten CRN — 75 casos en Otoño 2026, ninguno separado — y `autoAssignSchedule` trata cada CRN completo como unidad; el panel lo dice en una nota) y **"Rankear con MisProfes.com"** (requeriría las calificaciones de profesores de un sitio externo, que no tenemos). Revisado en nov 2026: `misprofes.com` redirige a una página de venta del dominio; el sitio real es **MisProfesores.com**, no ofrece API, y sus Términos de Uso dicen que "MisProfesores.com mantiene el derecho de propiedad de los Contenidos" sin autorizar su reuso en otros sitios — además son opiniones sobre personas con nombre. Por eso **solo se enlaza**: el panel trae un recuadro "¿También te importa el profesor?" con un link a `https://www.misprofesores.com` (`target="_blank" rel="noopener noreferrer"`, `trackEvent('/horario/misprofesores')`) y la aclaración "Sitio externo, no relacionado con el ITAM ni con PlanITAM". No se copia ni se muestra ninguna calificación; si algún día se quiere el ranking automático, primero hay que pedir permiso por escrito al sitio.

## `CourseGroupCard.tsx`

Tarjeta-acordeón de una materia (antes era el `.map` inline de `ScheduleTab`). Franja izquierda con el color de la materia (`coursePalette.ts`), nombre, clave y una línea de **estado**: "✓ Grupo 002 · MA JU 9:30–11:00" (`summarizeCrn`), "Choca con X" (el grupo elegido se traslapa), "Elige grupo · N opciones", "Todos sus grupos chocan con tu horario" o "Sin grupos este periodo". Conserva la nota de correquisito (`coreqNames`) y, para materias agregadas por búsqueda, "Agregada por búsqueda" + botón "×" (`onRemove` → `removeManualCourse`).

Abierta lista un renglón por CRN (`groupByCrn` + `groupSessions`, sin cambios de lógica): grupo, CRN, días/horario/salón por sesión y profesores en formato título (`toTitleCase`; ITACA los trae en mayúsculas). Son `<button role="radio">` dentro de un `role="radiogroup"`: clic en el elegido lo deselecciona (`onClear`), igual que el radio nativo con `onClick` de antes. **Traslape** (`conflictsByCrn`): se calcula para todos los CRN contra `selectedGroupObjects` de otras materias, y ahora dice **con qué materia** choca ("Choca con Pensamiento Matemático"), con borde punteado rojo (`error`) — aparece desde antes de elegir. Hover/foco de un renglón → `onPreview(rows)`; salir → `onPreview(null)`.

**Grupos quitados ("No usar")**: cada renglón trae a la derecha un botón **"No usar" / "Usar"** (aparte del `role="radio"`, porque un botón no puede ir dentro de otro) y, si la materia tiene más de un grupo, arriba de la lista van "Para generar: 6 de 8 grupos" con "Usar todos" / "Quitar todos" (para dejar solo unos pocos). Existe porque el alumno puede no querer a cierto profesor. Un grupo quitado se ve tachado y tenue, no entra al auto-completar ni al generador (`withoutExcluded`, `src/algorithms/excludedGroups.ts`), y se puede devolver. Quitar el grupo elegido deja la materia sin grupo; elegir a mano uno quitado lo devuelve. Vale para todas las opciones (A, B…) del periodo. `AutoPrefsPanel` explica la función y cuenta los quitados; si por eso una materia se queda sin grupo, el aviso de `runAutoAssign` dice cuál.

## `ScheduleSummary.tsx`

Barra fija bajo el calendario: totales ("Materias x / y", "Créditos" = suma de `planData[id].creditos` de las materias con grupo — las agregadas por búsqueda no traen créditos y se marcan con "+", "Horas/semana" = `weeklyMinutes` / 60), chips con los **CRNs para inscribirte** (punto de color por materia) y botones **"Copiar CRNs"** (`navigator.clipboard.writeText("2367, 2350, ...")`, con `window.prompt` de respaldo si el portapapeles falla; muestra "✓ ¡Copiados!" 2 s) y "Descargar Excel". En móvil los chips hacen scroll horizontal para no comerse la pantalla.

## `format.ts`

Helpers de presentación puros: `toTitleCase` (respeta "de/del/la/y..." en minúscula), `formatHorario` ("09:00-10:30" → "9:00–10:30"), `formatPeriodoLabel` ("OTOÑO 2026 LICENCIATURA" → "Otoño 2026"), `formatScrapedDate` (ISO → "21 sep 2026", `Intl` es-MX), `summarizeCrn` (resumen de sesiones de un CRN) y `weeklyMinutes` (minutos de clase por semana, contando una sola vez las filas repetidas por team-teaching).

## `MateriaSearchBar.tsx`

Buscador ("¿Una optativa u otra materia que no sale en tu plan?" / "Agregar materia por nombre o clave…") para ver el horario de **cualquier materia del periodo**, esté o no en el plan de estudios cargado — pensado para optativas, que `jsonPEs/` no incluye (ver "Issues conocidos de los datos" en el `CLAUDE.md` raíz). No hace falta traer datos extra: `groupsByCourse` ya trae **todo** el catálogo scrapeado del periodo (~500 materias, no solo las del plan — ver sección del scraper abajo), así que el buscador solo filtra `Object.keys(groupsByCourse)` por substring de clave o nombre (sin distinguir mayúsculas), excluyendo lo que ya está en `trackedCourseIds` (prop, recibe `allTrackedCourseIds` de `ScheduleTab`). Resultados en un panel flotante (nombre en formato título + clave). Click en un resultado → `addManualCourse(id)` del store.

Las materias agregadas así (`manualCourseIds`) se dibujan con la misma `CourseGroupCard` que las del plan, con la etiqueta "Agregada por búsqueda" y un botón "×" → `removeManualCourse(courseId)` (que además limpia cualquier grupo seleccionado para esa clave — si no, `selectedGroupObjects` la seguiría mostrando en el calendario aunque ya no esté en la lista, porque `groupsByCourse` sigue teniendo esa materia).

## `ScheduleOptionsBar.tsx`

Pestañas de "horarios guardados" (`SavedSchedule[]`) del periodo activo — pensado para cuando un grupo se cierra y hay que rearmar con otra combinación sin perder la anterior. Una pestaña por horario (`setActiveSchedule`) + "+ Otra opción" (`createSchedule`). Todo lo demás vive en un menú "⋯" (`ui/Popover.tsx`) sobre el horario activo: renombrar, duplicar (respaldo antes de inscribirse), **"Rehacer desde cero automáticamente"** (prop `onRebuildFromScratch` → `runAutoAssign(true)` de `ScheduleTab`), eliminar (oculto si solo queda uno — siempre debe existir al menos un horario por periodo) y, separado, **"Limpiar todo el periodo"**. Usa `window.prompt`/`window.confirm` nativos en vez de un modal propio — consistente con mantener esta feature simple. Antes "Limpiar horario" era un botón visible con el mismo peso que "+ Nueva opción"; ahora es una acción destructiva escondida en el menú.

"Limpiar todo el periodo" → `clearPeriodoSchedule()` del store, con `window.confirm` previo. Resetea **todo el periodo activo**: vuelve a un solo horario "Opción A" vacío y borra `manualCourseIdsByPeriodo` de ese periodo — no toca otros periodos. Existe porque `scheduleStore` es independiente de `curriculumStore` (ver `src/store/CLAUDE.md`): cambiar de plan/generación nunca limpia el horario por sí solo, así que esta es la vía manual para "empezar de cero" después de cambiar de plan.

## `coursePalette.ts`

10 colores fijos (`COURSE_PALETTE`) validados con el skill `dataviz` (`node scripts/validate_palette.js "<10 hex>" --mode light --pairs all` → ALL CHECKS PASS; la separación CVD de un par queda en la banda piso 8-12, aceptable porque cada bloque siempre lleva etiqueta directa de clave+nombre, no depende solo del color). Cada entrada trae `bg` (color de identidad: franja del bloque, punto en la lista/chips, relleno del Excel), `text` (texto sobre `bg`, solo Excel) y **`tint`** (20% de `bg` sobre el canvas `#faf9f5`, relleno del bloque en el calendario y del renglón elegido). En el rediseño se probó una paleta terrosa más "cálida" pero no pasó el validador (pares casi indistinguibles incluso con visión normal), así que se conservaron los mismos tonos y se suavizó su uso (pastel + franja) en vez de cambiarlos. `getCourseColor(courseId, orderedCourseIds)` asigna por índice (`orderedCourseIds.indexOf(courseId) % 10`) — el orden viene de `plannedCourseIds` (orden del plan de estudios), no del orden real en que el usuario marcó cada materia como planeada; es una simplificación deliberada para no necesitar estado nuevo en el store.

## `ScheduleTira.tsx`

Vista **por defecto** del horario: réplica de la tabla de la "tira de materias" oficial de ITACA — columna **HORA** con franjas de 30 min `07:00-07:30` … `21:30-22:00` (mismas constantes que el Excel de `scheduleExport.ts`), columnas **LUNES … SÁBADO** (el sábado siempre visible, como en la oficial — a diferencia de `ScheduleCalendar`, que lo oculta si no se usa) y en cada celda ocupada la clave-grupo **`{courseId}-{grupo}`** (ej. `ADM-15532-003`), repetida en cada media hora que ocupa la clase, igual que la oficial. `<table>` con `table-fixed` + `border-separate` (celdas con borde propio, como la oficial); `min-w-[860px]` con scroll horizontal en pantallas angostas para que la clave completa nunca se corte.

- `buildCells(rows)`: reparte las filas en celdas `"{dia}|{minutoInicioFranja}"` — una celda está ocupada si la clase se cruza con esa media hora. Dedup de team-teaching vía `groupSessions` (mismo patrón que el calendario).
- Sobre la tabla oficial se agregan solo ayudas de color: relleno `tint` + franja izquierda de 3px en `bg` (`coursePalette.ts`); traslape entre dos materias elegidas → celda roja con "⚠ A / B"; **vista previa** (`previewGroups`) → la clave del grupo bajo el mouse con contorno punteado (rojo + "⚠" si chocaría con otra materia ya elegida), y las celdas de la selección actual de esa misma materia se atenúan (opacidad 0.35). Pasar el mouse por una celda resalta todas las celdas de esa materia; clic → `onCellClick(courseId)`; `title` con nombre, clave-grupo, CRN, horario, salón y profesores.
- Sin selección ni vista previa: aviso "Tu tira aparecerá aquí".

## `ScheduleCalendar.tsx`

Vista alternativa ("Calendario" en el selector de `ScheduleTab`).

Grid semanal (1px = 1 minuto) de los grupos en `selectedGroups`, sobre `canvas` con líneas de hora `#ebe6df`. Props:

- `groups`: filas seleccionadas. `previewGroups`: filas del grupo bajo el mouse en la lista → bloques "fantasma" encima (z-10, ancho completo del día, borde punteado del color de la materia o rojo si chocaría, texto "Chocaría con tu horario"); los bloques ya elegidos de esa misma materia se atenúan (opacidad 0.35) para indicar que serían reemplazados.
- `rangeGroups`: **todas** las filas posibles de las materias en seguimiento — solo para fijar el rango de horas (desde `min(7, primera clase)` hasta la última hora usada, mínimo 9 horas visibles) y si aparece la columna del **sábado** (oculta si ninguna materia en seguimiento tiene clase en SA). Se calcula con todas las opciones, no solo las elegidas, para que el calendario no cambie de tamaño al pasar el mouse.
- `onBlockClick(courseId)`: los bloques son `<button>`; clic → `focusCourse` de `ScheduleTab`.

Columnas con nombre completo del día en escritorio ("Lunes") y abreviado en móvil ("LU"). En móvil las 5 columnas caben en el ancho de la pantalla (el `min-width: 520px` solo aplica desde `md:`), con texto de bloque a 11px y guiones automáticos (`hyphens-auto`, `lang="es"`). Cada bloque: relleno `tint`, franja izquierda de 4px en `bg`, nombre (2-3 renglones, o 1 truncado si el bloque mide < 50px) y "hora · salón"; el profesor y el CRN van en el `title`. Traslape entre bloques elegidos: contorno interior rojo (`error`) + texto "Traslape" (no se repinta sólido, para no perder de vista de qué materia es). Sin bloques ni vista previa: mensaje "Tu semana aparecerá aquí".

`groups` se agrupa primero por `courseId+crn` y luego por sesión vía `groupSessions` (`src/algorithms/scheduleOverlap.ts`) — un CRN con varios profesores en el mismo horario/día (team-teaching, ej. `ADM-12302`) genera **un solo bloque** con los profesores unidos por `" / "`, no uno por fila; teoría y laboratorio (horario/día distintos) se siguen dibujando como bloques separados (`toBlocks`, compartido por los bloques elegidos y los de vista previa).

Los bloques que se traslapan en el mismo día se reparten el ancho en columnas iguales (estilo Google Calendar) vía `layoutDayBlocks` (`src/algorithms/calendarLayout.ts`), llamado una vez por día sobre los bloques de ese día.

## `scheduleExport.ts`

`downloadScheduleWorkbook(schedules, groupsByCourse, courseNames, orderedCourseIds, fileNameBase)` genera un `.xlsx` con **una hoja por `SavedSchedule`** (nombrada como `schedule.name`, con des-duplicado tipo "Opción A (2)" si dos horarios comparten nombre) usando `exceljs` — es el único paquete gratuito que soporta relleno de color de celda desde el navegador (el `xlsx`/SheetJS gratuito no lo soporta).

Basado en revisar el archivo real de referencia de Braulio (`Horario Plantilla.xlsx`, inspeccionado con `openpyxl`, no solo la captura) — ahí la plantilla apila varios grids verticalmente en una sola hoja según fue rearmando su horario; aquí se optó por una hoja por opción en vez de apilar (mismo contenido, estructura más simple y sí escala a N opciones).

Por hoja:
- Grid semanal LU-SA en franjas de 30 min (7:00-22:00, mismas constantes que `ScheduleCalendar.tsx`), encabezado de día en negrita/gris (`BFBFBF`).
- Por cada grupo seleccionado en ese horario: celdas combinadas (`mergeCells`) del rango de tiempo (redondeado a franjas de 30 min), rellenas con el hex de `coursePalette.ts` de esa materia (directo, sin replicar el sistema de tema+tinte de Excel), texto en 3 líneas `{clave} {nombre}\n{profesor}\n{salón}`.
- **Traslapes sin resolver**: si dos grupos seleccionados chocan en el mismo horario/día, se queda el primero que se procesó y el resto no se dibuja en esa celda (a diferencia de `ScheduleCalendar.tsx`, que sí los parte en columnas) — limitación de alcance aceptada, un Excel no se presta bien a sub-dividir una celda.
- Tabla lateral "Materia | CRNs | 2da Opción" (mismo header gris/negrita) — clave de materia + CRN seleccionado; "2da Opción" siempre vacía (para llenar a mano, igual que en la plantilla real de Braulio, donde nunca se llenó).
- Descarga vía `Blob` + `<a>` temporal.

Test (`scheduleExport.test.ts`) simula las APIs de navegador (`Blob`, `URL.createObjectURL`, `document.createElement`) con `vi.stubGlobal` para capturar el buffer generado, y lo relee con `ExcelJS.Workbook().xlsx.load()` para verificar celdas/merges/colores/nombres de hoja — no es un test manual, corre en `npm test`.

## `ReportIssueModal.tsx`

Botón "Reporta un problema" que abre un modal (tipo de problema, clave de materia, nombre, grupo/CRN, carrera/plan, comentario). Sin backend propio (GitHub Pages) — el envío primario le pega directo a un webhook de Make.com, con fallback a un Google Form si ese webhook falla:

- **"Enviar reporte" (primario, `handleSubmit`)**: `POST` a `import.meta.env.VITE_MAKE_WEBHOOK_URL` con `{ title, body, tipo, clave }` (`title`/`body` armados por `buildIssueContent`, mismo formato Markdown de siempre) y header `x-make-apikey: {VITE_MAKE_WEBHOOK_API_KEY}`. Make valida esa API key de forma nativa en el propio webhook (sección "API Key authentication" al crearlo/editarlo, configurable con una o más keys) **antes** de correr el escenario — una request sin key válida ni siquiera dispara el módulo de GitHub, no hace falta un Filter manual comparando un secreto en el body. El escenario en sí es solo Webhook → módulo GitHub "Create an Issue", que crea el issue en `ITAM-Datalab/GrafITAM` sin que el estudiante necesite cuenta de GitHub ni cambiar de pestaña. La conexión de GitHub en Make usa un **Personal Access Token fine-grained** (no OAuth — OAuth de GitHub no permite acotar el acceso a un solo repo desde la pantalla de autorización, solo por scopes globales) con **Resource owner: `ITAM-Datalab`**, **Repository access: Only select repositories → `GrafITAM`**, permiso **Issues: Read and write** — así el token de la cuenta de Make (compartida con el datalab) no puede tocar otros repos de la organización. La API key sigue viviendo en el bundle JS del cliente igual (100% client-side, sin backend) — filtra bots/scrapers casuales, no es seguridad real contra alguien que inspeccione el bundle.
- **Fallback a Google Form (`handleSubmitGoogleForm`)**: si el fetch al webhook falla (`submitState === 'error'`), aparece un botón "Reportar por Google Form" que arma un link prellenado (`docs.google.com/forms/d/e/{GOOGLE_FORM_ID}/viewform?usp=pp_url&entry.NNN=...`) al form público "Reportar Problema - GrafItam" (`https://forms.gle/kG7GuWgdZoAYrye3A`, no requiere cuenta de Google) y lo abre en pestaña nueva. `GOOGLE_FORM_ENTRIES` mapea cada campo del modal a su `entry.NNNNNNNN` (sacados del HTML público del form, variable `FB_PUBLIC_LOAD_DATA_`, no de la API — **si Braulio agrega/quita/reordena una pregunta del form hay que volver a sacarlos**, ver `TIPO_FORM_OPTION` para el caso especial del campo "Tipo de problema": de las 6 categorías, 3 mapean a una opción de texto fijo del form (`materia_faltante`, `grupo_incorrecto`, `plan_faltante`) y 3 usan el mecanismo `__other_option__`/`other_option_response` de Google Forms (`otro`, y las 2 categorías nuevas `horario_incompleto`/`plan_dato_incorrecto`, que todavía no existen como opción fija en el form real)). No son datos sensibles — viven hardcodeados en el componente, sin env var ni secret de CI.
- **`TipoProblema`** (6 categorías, catálogo único sin filtrar por pestaña activa — el componente no recibe props ni lee ningún store, así que el `<select>` es el mismo sin importar desde qué pestaña se abrió): `materia_faltante`, `grupo_incorrecto`, `horario_incompleto` (falta una sesión dentro de un grupo que sí existe, ej. laboratorio), `plan_faltante`, `plan_dato_incorrecto` (dato mal parseado del plan/DAG: créditos, prerrequisitos, número de optativas, área), `otro`. Qué campo es obligatorio por tipo vive en `REQUIRED_FIELD` (una sola tabla, reusada por `isValid` y los 2 labels condicionales del form).
- **Env vars** (`VITE_MAKE_WEBHOOK_URL`, `VITE_MAKE_WEBHOOK_API_KEY`, ver `.env.example`): en CI, `deploy.yml` las inyecta desde los GitHub Actions secrets `MAKE_WEBHOOK_URL`/`MAKE_WEBHOOK_API_KEY` al correr `npm run build`. Quedan igual visibles en el bundle final compilado (no hay forma de ocultarlas sin backend) — el propósito de usar env vars es no dejarlas en texto plano en el historial de git y poder rotarlas sin commit.

Vive en el header de `App.tsx` (a la derecha, junto al chip del plan), no en el sidebar de `ScheduleTab` — así queda accesible sin importar en qué pestaña estés. No depende de ningún store ni prop, así que el montaje es independiente de la pestaña activa. El botón que lo abre es discreto (`btnGhost` con ícono de bandera; el texto "Reportar problema" solo aparece desde `sm:`) — antes era un botón relleno rojizo que competía como acción principal. El contenido del modal no se rediseñó.

## Cómo se llenan los datos: scraper automático (`horarios_scraper.py`, raíz del repo)

ITACA (`serviciosalumnos.itam.mx/b9prod/edsup/BWZKSENP.P_MenuServNoPers`; hasta nov 2026 era `itaca2.itam.mx:8443`, que ya no existe) es un portal Banner público — "Servicios no personalizados" **no requiere login**. El formulario real de búsqueda (confirmado inspeccionando el HTML crudo, no visible vía herramientas que renderizan a Markdown) es:

```html
<form action="BWZKSENP.P_Horarios2" method="POST">
  <input type="hidden" name="s" value="3077" />
  <select name="txt_materia">
    <option>ACT-11300-CALCULO ACTUARIAL I</option>
    ...
  </select>
</form>
```

- El menú (`P_MenuServNoPers`) lista varios periodos LICENCIATURA a la vez (ej. PRIMAVERA/VERANO/OTOÑO del mismo año), cada uno con su propio código `s=`. **Los códigos cambian cada semestre sin patrón fijo** (se van agregando incrementalmente a lo largo del año) — por eso el scraper los descubre leyendo el menú en cada corrida en vez de tenerlos fijos.
- Las materias en `P_Horarios1?s=...` están organizadas por **departamento** (ADM, MAT, ACT, ...), no por carrera — como los `courseId` de `jsonPEs/` ya usan claves de departamento, scrapear todas las materias de un periodo cubre automáticamente todas las carreras.
- Por cada materia se hace `POST` a `P_Horarios2` con `s` + `txt_materia` (el texto exacto de la opción) y se parsea la tabla de resultados (columnas `DEPTO.`, `CLAVE`, `GRUPO`, `CRN`, `TEORÍA O LABORATORIO`, `NOMBRE`, `PROF.`, `CRÉDITOS`, `HORARIO`, `DÍAS`, `SALÓN`, `CAMPUS`, `COMENTARIOS` — solo se usan las que mapean a `ScheduleGroup`).
- `courseId` = `DEPTO-CLAVE` (ej. `ACT-11300`).

### Output: `jsonHorarios/`

- Un JSON por periodo: `jsonHorarios/{slug}.json`, forma `Record<courseId, Omit<ScheduleGroup, 'courseId'>[]>` (el `courseId` se inyecta al cargar, en `src/data/horariosLoader.ts`, igual que antes hacía `ScheduleTab` a mano).
- Manifiesto `jsonHorarios/index.json`: `HorarioPeriodo[]` — `{ slug, label, sCode, scrapedAt, materiasConGrupos }`, en el orden en que aparecen en el menú (el último de la lista es el "último publicado", que es el default de la UI). Un periodo provisional lleva además `provisional: true` y `fuente: { nombre, url }`.

### Protecciones del scraper

- **Corrida incompleta**: si un periodo trae 0 materias o menos de la mitad (`MIN_FRACCION_MATERIAS`) de las que ya había, no se reemplaza y se conserva su entrada anterior. `scrape_periodo` se salta las materias cuyo request falla, así que un servidor a medias podía pisar datos buenos.
- **Periodo provisional**: se conserva en el índice (al final) mientras el ITAM no lo publique; cuando lo publica, el mismo slug se sobrescribe con los datos oficiales y pierde `provisional`/`fuente`.
- Pruebas sin red: `test_horarios_scraper.py`.

### Periodos provisionales (`scripts/importar_horarios.mjs`)

En nov-dic 2026 los servicios del ITAM se cayeron. Al 20 dic la dirección nueva ya respondía, pero sus páginas públicas de horarios daban 404 (el procedimiento `BWZKSENP` no está habilitado). Primavera 2027 se importó **una vez, a mano** de `horariositam.com` (datos del 7 dic; 551 materias, 1,041 grupos), que el jefe de DataLab propuso como fuente. **Antes de publicar, confirmar que se tiene el permiso del dueño de ese sitio.**

- El archivo es JavaScript ajeno: se lee como texto y se extraen valores con `JSON.parse`, nunca se ejecuta. No se importan las calificaciones de MisProfesores que también trae.
- **No trae CRN.** El importador pone `crn: "SIN-CRN-{grupo}"` como identificador interno (`src/algorithms/provisionalCrn.ts`), así `groupByCrn`, el auto-completar y el store funcionan igual. **Nunca se le muestra al alumno**: usar `isProvisionalCrn`/`crnLabel` en cualquier lugar nuevo que pinte un CRN. En pantalla: aviso en la barra lateral, "Datos provisionales al…", "Copiar grupos" (copia `MAT-14101-001`) en vez de "Copiar CRNs", y columna "Grupo (sin CRN)" en el Excel.
- La fuente separa laboratorios (`COM-11114-LAB`, grupo `001L`); el importador los regresa a su materia y grupo.
- Cuando llegan los datos oficiales, `reconcileSchedules` cambia cada `SIN-CRN-{grupo}` guardado por el CRN real del mismo número de grupo; si el grupo ya no existe, la materia queda sin grupo.
- El importador se niega a reemplazar un periodo que ya tenga datos oficiales.

### Automatización

`.github/workflows/scrape-horarios.yml` corre el scraper diario (cron) + `workflow_dispatch` manual. Si `jsonHorarios/` cambió, commitea directo a `main` con identidad `github-actions[bot]` — ese push **no** dispara `deploy.yml` (GitHub ignora los pushes hechos con `GITHUB_TOKEN`): la página se republica hasta el siguiente merge de una persona o corriendo `deploy.yml` a mano.

### Correr manualmente

```bash
python horarios_scraper.py   # auto-instala requests + beautifulsoup4 si faltan
```

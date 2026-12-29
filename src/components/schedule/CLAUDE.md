# Schedule (`src/components/schedule/`)

Dos pestañas de `App.tsx` (toggle sin react-router) comparten `ScheduleTab.tsx` con la prop `mode`: **"Este semestre"** (`mode="llevando"`, el horario que se está cursando) y **"Planear Horario"** (`mode="opciones"`, borradores). Cada una tiene su **propio periodo** y su propio catálogo de grupos en el store. Dominio independiente del plan de estudios: usa `useScheduleStore` (`src/store/scheduleStore.ts`) para los grupos/horarios y solo lee de `useCurriculumStore` la lista de materias `planeada` del plan activo (más las agregadas a mano por búsqueda, que no viven en `useCurriculumStore` — ver `MateriaSearchBar.tsx`).

## `ScheduleTab.tsx`

- `mode` elige de qué lado del store lee/escribe (periodo, `groupsByCourse`, grupos elegidos, buscadas y acciones); el resto del componente es el mismo.
- La lista que se dibuja la arma `trackedCourseIds` (`src/algorithms/trackedCourses.ts`): una Opción lista las Planeadas + buscadas + todo lo que tenga elegido (aunque la materia ya no sea Planeada); "Este semestre" lista solo las marcadas Llevando + sus buscadas. En "Este semestre" no hay barra de Opciones ni "Auto-asignar"; en las Opciones aparece "Llevar este horario" (`copyToLlevando` + `markLlevando`, con `window.confirm` que avisa si Llevando está en otro periodo y se va a reemplazar). El Excel usa un solo orden de colores; en "Este semestre" exporta una sola hoja.
- Selector de periodo (`<select>`, solo visible si `horarioPeriodos.length > 1`) → `setPeriodo` (Opciones) o `setPeriodoLlevando`. Por defecto se carga el último periodo publicado (ver store).
- Cada materia trackeada tiene un color fijo de `coursePalette.ts` (`getCourseColor(courseId, allTrackedCourseIds)`), mostrado como punto de color junto al nombre y como fondo de la fila cuando el grupo está seleccionado.
- Por materia sin grupos para el periodo elegido: mensaje "Sin grupos programados..." (no hay textarea/importación manual).
- Por materia con grupos: radio buttons (uno por grupo) con `selectGroup`/`clearGroup`. El `<input type="radio">` usa `onClick` (no `onChange`) para el toggle — un radio nativo no dispara `onChange` si vuelves a hacer click en el que ya está marcado, por eso el handler vive en `onClick` con `checked` controlado por React (`onChange` queda como no-op solo para evitar el warning de input controlado).
- `hasConflict` se calcula para **todas** las filas (estén o no seleccionadas) contra `selectedGroupObjects` de otras materias — así se avisa el traslape *antes* de elegir, no solo después. Estilo: borde punteado `alert-rust` (`#8C5E58`) + texto "Traslapa con tu selección actual" si hay conflicto; el fondo de color de materia solo aparece si la fila está `isSelected` (para no confundir "hay conflicto" con "está elegido").
- Botón "Auto-asignar horario sin traslapes" → `autoAssign(allTrackedCourseIds)` del store. **Importante**: pasar explícitamente la lista de materias a considerar — antes se le pasaba nada y corría sobre TODO `groupsByCourse` (~500 materias del periodo completo, no solo las trackeadas), lo cual congelaba la pestaña por el backtracking exponencial de `autoAssignSchedule`.
- Si `course.coreqGroup.length > 0`, debajo del nombre de la materia se muestra una nota ("⚭ Correquisito — llevar junto con...") con los nombres de las materias del grupo. Solo aplica a materias del plan (`course = planData?.[courseId]` puede ser `undefined` para una materia agregada por búsqueda, que no vive en `planData`).
- Botón "Descargar horario (Excel)": `import()` dinámico de `scheduleExport.ts` (no estático — `exceljs` pesa ~950 KB sin minificar/~272 KB gzip, y así solo se descarga cuando alguien realmente exporta, en vez de inflar el bundle principal para todos). Exporta **todos** los horarios guardados del periodo actual (uno por hoja).
- **Layout responsive**: la raíz es `flex flex-col md:flex-row` — por debajo de `md:` el sidebar (antes `w-[420px]` fijo, más ancho que cualquier celular) pasa a `w-full` y se apila en vez de ir al lado: ARRIBA del calendario en "Planear Horario" y DEBAJO en "Este semestre" (`order-1`/`order-2`; ahí el orden en teléfono es finales, calendario y luego materias y grupos); cada panel deja de manejar su propio scroll interno en móvil (`overflow-visible`) y es la raíz (`overflow-y-auto`) la que scrollea la pestaña completa. A partir de `md:` el comportamiento vuelve a ser el original: sidebar de ancho fijo con su propio scroll, calendario a la derecha con el suyo.

## `ScheduleChangesBanner.tsx` ("Cambió tu horario")

El store guarda en `seenByPeriodo` cómo se veía cada grupo elegido (`"clave|crn"`: días, hora, salón, profesor). La lógica es pura (`src/algorithms/scheduleChanges.ts`): `syncSeen` crea la referencia al abrir la app y al elegir, y conserva la vieja hasta que el usuario da "Entendido" (`aceptarCambios`). Un salón que antes venía vacío no cuenta. Un grupo que ya no existe se avisa aunque no haya referencia. No detecta cambios anteriores a la primera visita con esta función.

## `FinalExams.tsx` (exámenes finales)

Debajo del calendario, en ambas pestañas (en temporada de finales, "Este semestre" usa `FinalsSection` en su lugar): exámenes de los grupos elegidos (cruce por clave + número de grupo, `src/algorithms/exams.ts`), con los choques marcados. Datos en `jsonExamenes/` (`src/data/examenesLoader.ts`); si el periodo no tiene archivo, no se dibuja nada.

## `FinalsSection.tsx` (temporada de finales)

Fila de todos los finales de "Este semestre" (pasados atenuados, el siguiente resaltado; sin card de cuenta regresiva a propósito), y botón que copia un prompt para que una IA agregue los eventos al calendario (no hay `.ics`). Se muestra arriba del horario en "Este semestre" (sustituye a `FinalExams`); no tiene pestaña propia, a propósito. Visible del primer día de finales a `DIAS_DE_GRACIA` después del último (`src/algorithms/finals.ts`). Las fechas están en `src/data/finales.ts`, capturadas a mano de los calendarios escolares (son imágenes): **agregar cada año**. En dev, `?hoy=2026-12-10` simula la fecha.

## `SemesterPrompt.tsx` (prompt del semestre)

Solo en "Este semestre", junto al botón de Excel. El texto lo arma `promptSemestre` (`src/algorithms/semestre.ts`): un evento semanal por sesión y día, con las fechas sin clase ya calculadas, el último día de baja y los finales. Requiere `clases` en el periodo de `src/data/finales.ts`.

## `MateriaSearchBar.tsx`

Buscador por clave (ej. `EST-24124`), nombre de materia **o profesor** para ver el horario de **cualquier materia del periodo**, esté o no en el plan de estudios cargado — pensado para optativas, que `jsonPEs/` no incluye (ver "Issues conocidos de los datos" en el `CLAUDE.md` raíz). No hace falta traer datos extra: `groupsByCourse` ya trae **todo** el catálogo scrapeado del periodo (~500 materias, no solo las del plan — ver sección del scraper abajo), así que el buscador delega en `searchMaterias` (`src/algorithms/materiaSearch.ts`, puro): substring de clave o nombre, o nombre de profesor (sin acentos ni mayúsculas, vía `fold`; varias palabras deben estar en el **mismo** nombre de profesor), un resultado por materia con los profesores que coincidieron debajo, excluyendo lo ya en `trackedCourseIds` (prop, recibe `allTrackedCourseIds` de `ScheduleTab`), tope 30 con scroll. Recibe `groupsByCourse` y `onAdd` por props (cada pestaña tiene su catálogo y su lista de buscadas). Click en un resultado → `onAdd(id)` y `onAdded(id, profesores)`: `ScheduleTab` guarda esos profesores en estado local (no persiste) y marca "Tu profesor" en los grupos que los tienen.

Las materias agregadas así (`manualCourseIds`) se dibujan con el mismo código que las del plan en `ScheduleTab.tsx`, con una etiqueta "Agregada por búsqueda" y un botón "×" → `removeManualCourse`/`removeLlevandoManual` según la pestaña (que además limpia cualquier grupo seleccionado para esa clave — si no, `selectedGroupObjects` la seguiría mostrando en el calendario aunque ya no esté en el sidebar).

## `ScheduleOptionsBar.tsx`

Selector de "horarios guardados" (`SavedSchedule[]`) del periodo de las Opciones (solo en "Planear Horario") — pensado para cuando un grupo se cierra y hay que rearmar con otra combinación sin perder la anterior. Un tab por Opción (`setActiveSchedule`) y, sobre la activa: renombrar (✎), duplicar (⧉, útil como respaldo antes de inscribirse), eliminar (×, oculto si solo queda una) y "+ Nueva opción" (nombre sugerido con `nextOpcionName`: "Opción 1", "Opción 2"…). Usa `window.prompt`/`window.confirm` nativos en vez de un modal propio.

Botón "Limpiar horario" → `clearPeriodoSchedule()` del store, con `window.confirm` previo (destructivo). Vuelve a una sola "Opción 1" vacía y borra las buscadas de las Opciones de ese periodo; no toca otros periodos ni "Este semestre". Existe porque `scheduleStore` es independiente de `curriculumStore` (ver `src/store/CLAUDE.md`): cambiar de plan en `PlanSelector.tsx` nunca limpia el horario por sí solo.

## `coursePalette.ts`

10 colores fijos (`COURSE_PALETTE`) validados con el skill `dataviz` (`node scripts/validate_palette.js "<10 hex>" --mode light --pairs all` → ALL CHECKS PASS; la separación CVD de un par queda en la banda piso 8-12, aceptable porque cada bloque siempre lleva etiqueta directa de clave+nombre, no depende solo del color). `getCourseColor(courseId, orderedCourseIds)` asigna por índice (`orderedCourseIds.indexOf(courseId) % 10`) — el orden viene de `plannedCourseIds` (orden del plan de estudios), no del orden real en que el usuario marcó cada materia como planeada; es una simplificación deliberada para no necesitar estado nuevo en el store.

## `ScheduleCalendar.tsx`

Grid semanal (LU-SA, horas 7:00-22:00, 1px = 1 minuto) de los grupos en `selectedGroups`, con fondo `bg-base-cream` y líneas de hora/día marcadas (`itam-dark/25`) para que se vean sobre el fondo de la app. El grid tiene un `min-width: 560px` y su contenedor es `overflow-x-auto` — en pantallas angostas el fallback es scroll horizontal en vez de columnas de día ilegibles (las 6 columnas usan `1fr`, sin piso propio). Cada bloque usa el color de su materia (`coursePalette.ts`); si hay traslape con otro bloque seleccionado, se le agrega un borde punteado `#8C5E58` encima (no se repinta de rojo sólido, para no perder de vista de qué materia es). El bloque muestra 3 líneas: clave + nombre, salón, y profesor(es) + horario — con wrap normal (no `truncate` de una sola línea) y una altura mínima de 26px para que hasta las clases más cortas alcancen a mostrarlas; el `overflow-hidden` del bloque sigue como red de seguridad si aun así no caben, y el `title` del div trae el detalle completo (incluyendo salón) para hover.

`groups` (prop, filas seleccionadas de potencialmente varias materias) se agrupa primero por `courseId+crn` y luego por sesión vía `groupSessions` (`src/algorithms/scheduleOverlap.ts`) — un CRN con varios profesores en el mismo horario/día (team-teaching, ej. `ADM-12302`) genera **un solo bloque** con los profesores unidos por `" / "`, no uno por fila; teoría y laboratorio (horario/día distintos) se siguen dibujando como bloques separados.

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

Vive en el header de `App.tsx` (junto al tab-switcher, alineado a la derecha), no en el sidebar de `ScheduleTab` — así queda accesible sin importar en qué pestaña estés (Plan de Estudios u Horario). No depende de ningún store ni prop, así que el montaje es independiente de la pestaña activa.

## Cómo se llenan los datos: `horarios_scraper.py` (raíz del repo)

La fuente es la página oficial de Dirección Escolar (`https://sites.google.com/view/direccionescolaritam/servicios-escolares`), un Google Sites. El buscador de horarios viene embebido en un atributo `data-code`, con los datos como JSON comprimido (zlib + base64). Un solo GET, nunca se ejecuta el JS, solo stdlib. Fuentes anteriores: ITACA (hasta nov-2026) y horariositam.com (hasta dic-2026, se quedó atrás respecto a la oficial).

- **El dataset se reconoce por su forma** (filas de 9 columnas con lista de sesiones), no por el nombre de la variable: la misma página trae exámenes finales y otros datos. Si no hay exactamente uno, falla.
- **Periodo** del título "Horarios {Temporada} {Año}"; `scrapedAt` de "Información al {fecha}" (mediodía UTC), no de la hora de la corrida.
- **Solo publica el periodo vigente.** Los periodos anteriores se conservan como JSON ya generados; `index.json` se actualiza por slug, ordenado por año y temporada (el último es el default de la UI).
- **`crn` es el NRC.** Los periodos viejos conservan su CRN de ITACA.
- **Una fila por sesión y profesor** (" / " separa profesores). Los labs ya vienen como otra sesión del mismo grupo. El salón de la sesión manda sobre el del grupo; la nota "Aulas PF" se anexa al salón. No hay `campus`.
- **Grupos sin horario** se omiten con un `AVISO` en stderr.
- **Horarios guardados por número de grupo:** Primavera 2027 se publicó un tiempo sin CRN. `src/algorithms/nrcRemap.ts` los convierte a NRC al rehidratar el store (idempotente; también pasa `X-LAB` a `X`).
- **Guard:** termina con error y sin escribir nada si cambia el formato, hay menos de `MIN_GRUPOS` grupos o caen más de `MAX_CAIDA_PCT`% contra el JSON existente del mismo periodo. Existe porque un scraper anterior commiteó 91 de 522 materias durante la caída de ITACA.

### Output: `jsonHorarios/`

- Un JSON por periodo: `jsonHorarios/{slug}.json`, forma `Record<courseId, Omit<ScheduleGroup, 'courseId'>[]>` (el `courseId` se inyecta al cargar, en `src/data/horariosLoader.ts`).
- Manifiesto `jsonHorarios/index.json`: `HorarioPeriodo[]` — `{ slug, label, sCode, scrapedAt, materiasConGrupos, sinCrn? }`. `sCode` era el código de periodo de ITACA; vacío con la fuente actual. `sinCrn` ya no lo escribe el scraper; el frontend aún lo soporta.

### Output: `jsonExamenes/`

El mismo scraper lee el dataset de exámenes (filas de 8 columnas con `days`) y el periodo de "Exámenes finales {Temporada} {Año}". Si falla, solo imprime `AVISO` y conserva el archivo anterior.

### Automatización

`.github/workflows/scrape-horarios.yml` corre diario (cron) + `workflow_dispatch`. Si `jsonHorarios/` o `jsonExamenes/` cambiaron, commitea a `main` con `github-actions[bot]` y después dispara `deploy.yml` con `gh workflow run`: un push hecho con `GITHUB_TOKEN` **no** dispara workflows `on: push`, así que sin ese paso Pages no se republica.

### Correr manualmente

```bash
python horarios_scraper.py                     # descarga
python horarios_scraper.py --archivo pagina.html  # usa una copia local
python -m pytest test_horarios_scraper.py      # tests, sin red
```

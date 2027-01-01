import { useEffect, useMemo, useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { useScheduleStore } from '../../store/scheduleStore'
import { horarioPeriodos } from '../../data/horariosLoader'
import { countExcluded } from '../../algorithms/excludedGroups'
import { newestFirst, trackedCourseIds } from '../../algorithms/trackedCourses'
import { computeEnrollment } from '../../algorithms/enrollment'
import { clashingCourses } from '../../algorithms/scheduleAssign'
import { getCourseColor } from './coursePalette'
import type { ScheduleGroup, SelectedGroups } from '../../types/schedule'
import ScheduleCalendar from './ScheduleCalendar'
import ScheduleTira from './ScheduleTira'
import AutoPrefsPanel from './AutoPrefsPanel'
import ScheduleOptionsBar from './ScheduleOptionsBar'
import { renderScheduleImage } from './renderScheduleImage'
import { copyImage } from './shareImage'
import ScheduleSummary from './ScheduleSummary'
import MateriaSearchBar from './MateriaSearchBar'
import CourseGroupCard from './CourseGroupCard'
import ScheduleChangesBanner from './ScheduleChangesBanner'
import FinalExams from './FinalExams'
import FinalsSection from './FinalsSection'
import SemesterPrompt from './SemesterPrompt'
import { useIsMobile } from '../mobile/useIsMobile'
import { TEMPORADAS_FINALES, type TemporadaFinales } from '../../data/finales'
import { promptSemestre } from '../../algorithms/semestre'
import { loadExamenesForPeriodo } from '../../data/examenesLoader'
import { formatPeriodoLabel, formatScrapedDate, toTitleCase } from './format'
import { btnPrimary, btnSecondary, select, btnSecondarySm } from '../ui/styles'

interface Props {
  /** 'llevando' = pestaña "Este semestre"; 'opciones' = "Planear horario". Cada una con su propio periodo. */
  mode: 'llevando' | 'opciones'
  /** Temporada de finales vigente; solo se pasa a "Este semestre". */
  temporada?: TemporadaFinales | null
  ahora?: string
  onGoToPlan: () => void
  onGoToSemestre: () => void
}

interface Toast {
  message: string
  /** Selección anterior, para "Deshacer". */
  previous: SelectedGroups | null
  action?: { label: string; onClick: () => void }
}

type CalendarView = 'tira' | 'calendario'

const CALENDAR_VIEW_KEY = 'grafitam-schedule-view'

/** Por defecto, el mismo formato que la tira de materias oficial de ITACA. */
function readStoredCalendarView(): CalendarView {
  return localStorage.getItem(CALENDAR_VIEW_KEY) === 'calendario' ? 'calendario' : 'tira'
}

export default function ScheduleTab({ mode, temporada, ahora, onGoToPlan, onGoToSemestre }: Props) {
  const isLlevando = mode === 'llevando'
  const isMobile = useIsMobile()
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const markLlevando = useCurriculumStore((s) => s.markLlevando)

  const store = useScheduleStore()
  const selectedPeriodo = isLlevando ? store.llevandoPeriodo : store.selectedPeriodo
  const groupsByCourse = isLlevando ? store.llevandoGroupsByCourse : store.groupsByCourse
  const selectedGroups = isLlevando ? store.llevandoSelectedGroups : store.selectedGroups
  const setPeriodo = isLlevando ? store.setPeriodoLlevando : store.setPeriodo
  const selectGroup = isLlevando ? store.selectLlevandoGroup : store.selectGroup
  const clearGroup = isLlevando ? store.clearLlevandoGroup : store.clearGroup
  const removeManualCourse = isLlevando ? store.removeLlevandoManual : store.removeManualCourse
  const { autoAssign, setExcludedGroups, includeAllGroups, restoreSelectedGroups, copyToLlevando } = store

  const [downloading, setDownloading] = useState(false)
  const [preview, setPreview] = useState<ScheduleGroup[] | null>(null)
  // Apertura manual de tarjetas; sin entrada, solo se abre la primera materia sin grupo.
  const [openOverride, setOpenOverride] = useState<Record<string, boolean>>({})
  const [mobileView, setMobileView] = useState<'list' | 'calendar'>(
    // En "Este semestre" lo primero en teléfono es el horario, si ya hay uno armado.
    isLlevando && Object.keys(selectedGroups).length > 0 ? 'calendar' : 'list',
  )
  const [calendarView, setCalendarView] = useState(readStoredCalendarView)
  const changeCalendarView = (next: CalendarView) => {
    localStorage.setItem(CALENDAR_VIEW_KEY, next)
    setCalendarView(next)
  }
  const [toast, setToast] = useState<Toast | null>(null)
  // Profesor(es) con los que se encontró cada materia agregada por búsqueda (no persiste).
  const [profesorPorMateria, setProfesorPorMateria] = useState<Record<string, string[]>>({})

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 8000)
    return () => clearTimeout(t)
  }, [toast])

  // Las Opciones guardadas del periodo (Este semestre es un solo horario, sin Opciones).
  const schedules = useMemo(
    () => (isLlevando || !selectedPeriodo ? [] : (store.schedulesByPeriodo[selectedPeriodo] ?? [])),
    [isLlevando, selectedPeriodo, store.schedulesByPeriodo],
  )
  const activeSchedule = schedules.find((s) => s.id === store.activeScheduleIdByPeriodo[selectedPeriodo ?? ''])

  const planeadas = useMemo(
    () => (planData ? Object.keys(planData).filter((id) => userState[id]?.planeada) : []),
    [planData, userState],
  )
  const llevando = useMemo(
    () => (planData ? Object.keys(planData).filter((id) => userState[id]?.llevando) : []),
    [planData, userState],
  )
  const manualCourseIds = useMemo(
    () =>
      isLlevando
        ? store.llevandoManualIds
        : selectedPeriodo
          ? (store.manualCourseIdsByPeriodo[selectedPeriodo] ?? [])
          : [],
    [isLlevando, selectedPeriodo, store.llevandoManualIds, store.manualCourseIdsByPeriodo],
  )

  const allTrackedCourseIds = useMemo(
    () =>
      trackedCourseIds({
        kind: isLlevando ? 'llevando' : 'opcion',
        planeadas,
        llevando,
        manual: manualCourseIds,
        selectedGroups,
      }),
    [isLlevando, planeadas, llevando, manualCourseIds, selectedGroups],
  )

  // Solo cambia cómo se lista; colores, calendario y Excel usan allTrackedCourseIds.
  const displayCourseIds = useMemo(
    () =>
      isLlevando
        ? allTrackedCourseIds
        : newestFirst(allTrackedCourseIds, manualCourseIds, (id) => userState[id]?.planeadaEn),
    [isLlevando, allTrackedCourseIds, manualCourseIds, userState],
  )

  // Un solo orden de colores y nombres para todas las hojas del Excel.
  const exportCourseIds = useMemo(
    () =>
      isLlevando
        ? allTrackedCourseIds
        : Array.from(
            new Set([...planeadas, ...manualCourseIds, ...schedules.flatMap((s) => Object.keys(s.selectedGroups))]),
          ),
    [isLlevando, allTrackedCourseIds, planeadas, manualCourseIds, schedules],
  )

  const courseNames = useMemo(() => {
    const names: Record<string, string> = {}
    for (const id of [...allTrackedCourseIds, ...exportCourseIds]) {
      const itacaName = groupsByCourse[id]?.[0]?.nombre
      names[id] = planData?.[id]?.nombre ?? (itacaName ? toTitleCase(itacaName) : id)
    }
    return names
  }, [planData, allTrackedCourseIds, exportCourseIds, groupsByCourse])

  const selectedGroupObjects: ScheduleGroup[] = useMemo(() => {
    // Un CRN puede traer varias filas (teoría + laboratorio) -- incluirlas todas.
    return Object.entries(selectedGroups).flatMap(
      ([courseId, crn]) => groupsByCourse[courseId]?.filter((g) => g.crn === crn) ?? [],
    )
  }, [selectedGroups, groupsByCourse])

  const rangeGroups = useMemo(
    () => allTrackedCourseIds.flatMap((id) => groupsByCourse[id] ?? []),
    [allTrackedCourseIds, groupsByCourse],
  )

  const excludedGroups = (!isLlevando && selectedPeriodo && store.excludedGroupsByPeriodo[selectedPeriodo]) || {}
  const excludedCount = countExcluded(groupsByCourse, excludedGroups, allTrackedCourseIds)

  const coursesWithGroups = allTrackedCourseIds.filter((id) => (groupsByCourse[id]?.length ?? 0) > 0)
  const assignedCount = coursesWithGroups.filter((id) => selectedGroups[id]).length
  const firstUnassigned =
    displayCourseIds.find((id) => (groupsByCourse[id]?.length ?? 0) > 0 && !selectedGroups[id]) ?? null
  const isExpanded = (id: string) => openOverride[id] ?? id === firstUnassigned

  const hasClashes = useMemo(
    () => clashingCourses(selectedGroupObjects.filter((g) => allTrackedCourseIds.includes(g.courseId))).size > 0,
    [selectedGroupObjects, allTrackedCourseIds],
  )

  const periodo = horarioPeriodos.find((p) => p.slug === selectedPeriodo)
  const sinCrn = periodo?.sinCrn ?? false

  // Lo que revisa el aviso de cambios: Este semestre, o todas las Opciones del periodo.
  const selections = useMemo(
    () => (isLlevando ? Object.entries(selectedGroups) : schedules.flatMap((s) => Object.entries(s.selectedGroups))),
    [isLlevando, selectedGroups, schedules],
  )

  // "Llevar este horario": si Este semestre está en otro periodo, se reemplaza por completo.
  const samePeriodo = store.llevandoPeriodo === store.selectedPeriodo
  const enrollment = useMemo(
    () =>
      !isLlevando && activeSchedule && planData
        ? computeEnrollment(
            activeSchedule.selectedGroups,
            new Set(Object.keys(planData)),
            store.groupsByCourse,
            samePeriodo ? store.llevandoSelectedGroups : {},
            samePeriodo ? store.llevandoManualIds : [],
          )
        : null,
    [
      isLlevando,
      activeSchedule,
      planData,
      store.groupsByCourse,
      samePeriodo,
      store.llevandoSelectedGroups,
      store.llevandoManualIds,
    ],
  )
  const canLlevar = enrollment !== null && enrollment.planCourses.length + enrollment.manualCourses.length > 0

  const handleLlevar = () => {
    if (!activeSchedule || !enrollment || !planData) return
    const n = enrollment.planCourses.length
    const replaced = enrollment.replaced.map((id) => courseNames[id] ?? id).join(', ')
    const message = [
      `¿Llevar «${activeSchedule.name}»? Sus grupos se copian a «Este semestre» y ${
        n === 1 ? '1 materia de tu plan se marca' : `${n} materias de tu plan se marcan`
      } como Llevando.`,
      samePeriodo
        ? ''
        : `«Este semestre» estaba en otro periodo: pasa a ${periodo ? formatPeriodoLabel(periodo.label) : 'este'} y sus grupos actuales se reemplazan.`,
      replaced ? `Se reemplaza el grupo que ya tenías de: ${replaced}.` : '',
      'La opción se queda como está.',
    ]
      .filter(Boolean)
      .join(' ')
    if (!window.confirm(message)) return
    copyToLlevando(activeSchedule.id, Object.keys(planData))
    markLlevando(enrollment.planCourses)
    setToast({
      message: `«${activeSchedule.name}» ya está en Este semestre.`,
      previous: null,
      action: { label: 'Verlo', onClick: onGoToSemestre },
    })
  }

  const handleDownload = async () => {
    if (!selectedPeriodo) return
    const toExport = isLlevando ? [{ id: 'llevando', name: 'Este semestre', selectedGroups }] : schedules
    if (toExport.length === 0) return
    setDownloading(true)
    try {
      const { downloadScheduleWorkbook } = await import('./scheduleExport')
      await downloadScheduleWorkbook(
        toExport,
        groupsByCourse,
        courseNames,
        exportCourseIds,
        selectedPeriodo,
        sinCrn,
      )
    } finally {
      setDownloading(false)
    }
  }

  const handleCopyImage = async () => {
    const label = periodo?.label ?? selectedPeriodo ?? ''
    const image = renderScheduleImage({
      groups: selectedGroupObjects,
      orderedCourseIds: allTrackedCourseIds,
      courseNames,
      title: `Mi horario · ${formatPeriodoLabel(label)}`,
    })
    try {
      const result = await copyImage(image, 'mi-horario.png')
      if (result === 'cancelled') return
      const messages = { copied: 'Imagen copiada', shared: 'Imagen compartida', downloaded: 'Imagen descargada' }
      setToast({ message: messages[result], previous: null })
    } catch {
      setToast({ message: 'No se pudo generar la imagen', previous: null })
    }
  }

  const runAutoAssign = (fresh: boolean) => {
    const previous = { ...selectedGroups }
    const before = coursesWithGroups.filter((id) => previous[id]).length
    autoAssign(allTrackedCourseIds, { fresh })
    const next = useScheduleStore.getState().selectedGroups
    const after = coursesWithGroups.filter((id) => next[id]).length
    const missing = coursesWithGroups.length - after
    const changed = JSON.stringify(previous) !== JSON.stringify(next)

    const nameList = (ids: string[]) => ids.map((id) => courseNames[id]).join(', ')
    const moved = coursesWithGroups.filter((id) => previous[id] && next[id] && previous[id] !== next[id])
    const added = after - before
    const parts: string[] = []
    if (fresh)
      parts.push(`Horario generado con tus preferencias: ${after} de ${coursesWithGroups.length} materias sin traslapes.`)
    else {
      if (moved.length > 0)
        parts.push(
          `Para que nada choque, cambió de grupo: ${moved
            .map((id) => `${courseNames[id]} (ahora ${groupsByCourse[id].find((g) => g.crn === next[id])?.grupo})`)
            .join(', ')}.`,
        )
      if (added > 0) parts.push(`Se ${added === 1 ? 'agregó 1 materia' : `agregaron ${added} materias`} sin traslapes.`)
      if (parts.length === 0 && missing === 0) parts.push('Tu horario ya está completo y sin choques.')
    }
    if (missing > 0) parts.push(`No cupo sin traslape: ${nameList(coursesWithGroups.filter((id) => !next[id]))}.`)
    // Si lo que falta es por grupos quitados, decir de qué materia para que el alumno pueda devolver alguno.
    const limited = coursesWithGroups.filter((id) => !next[id] && excludedGroups[id]?.length)
    if (limited.length > 0) parts.push(`Quitaste grupos de ${nameList(limited)}: prueba volver a usar alguno.`)
    setOpenOverride({})
    setToast({ message: parts.join(' '), previous: changed ? previous : null })
  }

  const focusCourse = (courseId: string) => {
    setOpenOverride((prev) => ({ ...prev, [courseId]: true }))
    setMobileView('list')
    requestAnimationFrame(() => {
      document.getElementById(`course-${courseId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const calendario = isLlevando ? TEMPORADAS_FINALES.find((t) => t.slug === selectedPeriodo) : undefined
  const semestre = calendario
    ? promptSemestre({
        periodo: calendario,
        selected: selectedGroups,
        data: groupsByCourse,
        exams: loadExamenesForPeriodo(calendario.slug),
        names: courseNames,
      })
    : null

  const finales = temporada && ahora ? <FinalsSection temporada={temporada} ahora={ahora} /> : null

  if (!planData) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 px-6 text-center">
        <p className="font-serif text-3xl text-ink">Primero, elige tu plan de estudios</p>
        <p className="text-sm text-muted max-w-sm">Así sabremos qué materias te tocan este semestre.</p>
        <button onClick={onGoToPlan} className={btnPrimary}>
          Ir al plan de estudios
        </button>
      </div>
    )
  }

  return (
    <div className="relative flex flex-col h-full">
      <div className="md:hidden flex gap-1 p-2 border-b border-hairline bg-canvas" role="tablist">
        {(['list', 'calendar'] as const).map((view) => (
          <button
            key={view}
            role="tab"
            aria-selected={mobileView === view}
            onClick={() => setMobileView(view)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium ${
              mobileView === view ? 'bg-surface-card text-ink' : 'text-muted'
            }`}
          >
            {view === 'list' ? `Materias (${assignedCount}/${coursesWithGroups.length})` : 'Calendario'}
          </button>
        ))}
      </div>

      <div className="flex-1 flex min-h-0">
        <aside
          className={`${mobileView === 'list' ? 'flex' : 'hidden'} md:flex flex-col w-full md:w-[400px] flex-shrink-0 md:border-r border-hairline bg-surface-soft overflow-y-auto`}
        >
          {/* En teléfono solo se ve una columna a la vez: los finales van arriba de las dos. */}
          {isMobile && finales && <div className="flex-shrink-0">{finales}</div>}
          <div className="flex-shrink-0 p-4 space-y-3.5 bg-canvas border-b border-hairline">
            <div className="flex items-center justify-between gap-2">
              {horarioPeriodos.length > 1 ? (
                <select
                  value={selectedPeriodo ?? ''}
                  onChange={(e) => setPeriodo(e.target.value)}
                  className={select}
                  aria-label="Periodo"
                >
                  {horarioPeriodos.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {formatPeriodoLabel(p.label)}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-serif text-[22px] leading-none text-ink">
                  {periodo ? formatPeriodoLabel(periodo.label) : 'Horarios'}
                </span>
              )}
              {periodo && (
                <span className="text-[12px] text-muted text-right" title="Fecha en que se leyeron los grupos del ITAM">
                  Grupos del ITAM al {formatScrapedDate(periodo.scrapedAt)}
                </span>
              )}
            </div>

            {selectedPeriodo && (
              <ScheduleChangesBanner
                periodo={selectedPeriodo}
                selections={selections}
                groupsByCourse={groupsByCourse}
              />
            )}

            {isLlevando ? (
              <p className="text-[13px] text-body">
                El horario del semestre que estás cursando, con las materias que marcaste como{' '}
                <strong className="font-medium text-llevando">◐ Llevando</strong>.
              </p>
            ) : (
              <ScheduleOptionsBar onRebuildFromScratch={() => runAutoAssign(true)} />
            )}

            {semestre && (
              <div className="flex flex-wrap gap-2">
                <SemesterPrompt prompt={semestre} />
              </div>
            )}

            {coursesWithGroups.length > 0 && (
              <div>
                <div className="flex justify-between text-[12px] text-muted mb-1.5">
                  <span>
                    <strong className="font-semibold text-ink">{assignedCount}</strong> de {coursesWithGroups.length}{' '}
                    materias con grupo
                  </span>
                  {hasClashes ? (
                    <span className="text-error font-medium">⚠ Hay materias que chocan</span>
                  ) : (
                    assignedCount === coursesWithGroups.length && (
                      <span className="text-success font-medium">¡Listo!</span>
                    )
                  )}
                </div>
                <div className="h-1.5 rounded-full bg-surface-strong overflow-hidden" aria-hidden>
                  <div
                    className="h-full rounded-full bg-primary transition-[width]"
                    style={{ width: `${(assignedCount / coursesWithGroups.length) * 100}%` }}
                  />
                </div>
              </div>
            )}

            {!isLlevando && (
              <>
                <button
                  onClick={() => runAutoAssign(false)}
                  disabled={coursesWithGroups.length === 0}
                  className={`${btnPrimary} w-full`}
                  title="Completa las materias que te faltan y arregla los choques, respetando los grupos que elegiste a mano"
                >
                  {hasClashes ? '✦ Arreglar choques y completar' : '✦ Auto-completar mi horario'}
                </button>

                <AutoPrefsPanel
                  onGenerate={() => runAutoAssign(true)}
                  disabled={coursesWithGroups.length === 0}
                  excludedCount={excludedCount}
                  onIncludeAll={includeAllGroups}
                />
              </>
            )}

            <MateriaSearchBar
              trackedCourseIds={allTrackedCourseIds}
              groupsByCourse={groupsByCourse}
              onAdd={isLlevando ? store.addLlevandoManual : store.addManualCourse}
              onAdded={(id, profesores) => {
                if (profesores.length > 0) setProfesorPorMateria((prev) => ({ ...prev, [id]: profesores }))
              }}
            />
          </div>

          {/* onMouseLeave: red de seguridad por si una fila se desmonta (tarjeta que se cierra al elegir) sin disparar su propio mouseleave. */}
          <div className="flex-1 p-3 md:p-4 space-y-2.5" onMouseLeave={() => setPreview(null)}>
            {allTrackedCourseIds.length === 0 ? (
              <div className="rounded-xl bg-canvas border border-dashed border-hairline p-5 text-center">
                <p className="font-serif text-xl text-ink">
                  {isLlevando ? 'Aún no marcas lo que estás llevando' : 'Aún no eliges materias para tu horario'}
                </p>
                <p className="mt-2 text-[13px] text-muted">
                  En tu plan de estudios, marca con{' '}
                  <strong className="font-medium text-ink">{isLlevando ? '◐ Llevando' : '→ Planeada'}</strong> las
                  materias que {isLlevando ? 'estás cursando' : 'vas a llevar'}. También puedes agregar optativas con el
                  buscador de arriba.
                </p>
                <button onClick={onGoToPlan} className={`${btnSecondary} mt-4`}>
                  Ir a mi plan de estudios
                </button>
              </div>
            ) : (
              displayCourseIds.map((courseId) => {
                const course = planData[courseId]
                const expanded = isExpanded(courseId)
                const isManual = manualCourseIds.includes(courseId)
                // En una Opción guardada puede haber materias que ya no están marcadas como Planeada.
                const isLeftover = !isLlevando && !isManual && !planeadas.includes(courseId)
                return (
                  <CourseGroupCard
                    key={courseId}
                    courseId={courseId}
                    name={courseNames[courseId]}
                    color={getCourseColor(courseId, allTrackedCourseIds)}
                    groups={groupsByCourse[courseId] ?? []}
                    selectedCrn={selectedGroups[courseId]}
                    selectedGroupObjects={selectedGroupObjects}
                    courseNames={courseNames}
                    coreqNames={(course?.coreqGroup ?? []).map((id) => planData[id]?.nombre ?? id)}
                    excludedCrns={excludedGroups[courseId] ?? []}
                    onExcludedChange={
                      isLlevando
                        ? undefined
                        : (crns) => {
                            setExcludedGroups(courseId, crns)
                            setOpenOverride((prev) => ({ ...prev, [courseId]: true }))
                            // "Deshacer" regresaría un grupo que se acaba de quitar.
                            setToast(null)
                          }
                    }
                    note={
                      isManual
                        ? 'Agregada por búsqueda'
                        : isLeftover
                          ? 'Ya no la tienes como Planeada, pero sigue en esta opción'
                          : undefined
                    }
                    tusProfesores={profesorPorMateria[courseId] ?? []}
                    sinCrn={sinCrn}
                    expanded={expanded}
                    onToggleExpand={() => setOpenOverride((prev) => ({ ...prev, [courseId]: !expanded }))}
                    onSelect={(crn) => {
                      selectGroup(courseId, crn)
                      // Al elegir, la tarjeta se cierra y se abre la siguiente materia pendiente.
                      setOpenOverride((prev) => ({ ...prev, [courseId]: false }))
                    }}
                    onClear={() => clearGroup(courseId)}
                    onRemove={
                      isManual
                        ? () => {
                            removeManualCourse(courseId)
                            setProfesorPorMateria(({ [courseId]: _quitada, ...rest }) => rest)
                          }
                        : isLeftover
                          ? () => clearGroup(courseId)
                          : undefined
                    }
                    onPreview={setPreview}
                  />
                )
              })
            )}
          </div>
        </aside>

        <section
          className={`${mobileView === 'calendar' ? 'flex' : 'hidden'} md:flex flex-1 min-w-0 flex-col bg-canvas`}
        >
          <div className="flex-1 overflow-auto">
            {finales}
            <div className="p-3 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-[13px] text-body">
                <span className="font-semibold text-ink">Periodo:</span>{' '}
                {periodo?.label ?? (selectedPeriodo ? formatPeriodoLabel(selectedPeriodo) : '')}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {/* En teléfono este botón va en la barra de abajo (`ScheduleSummary`). */}
                {!isMobile && (
                  <button
                    onClick={handleCopyImage}
                    disabled={selectedGroupObjects.length === 0}
                    className={btnSecondarySm}
                  >
                    Copiar imagen
                  </button>
                )}
                <div className="flex gap-1 rounded-lg bg-surface-soft p-1" role="tablist" aria-label="Vista del horario">
                  {(
                    [
                      ['tira', 'Como mi tira de materias'],
                      ['calendario', 'Calendario'],
                    ] as const
                  ).map(([view, label]) => (
                    <button
                      key={view}
                      role="tab"
                      aria-selected={calendarView === view}
                      onClick={() => changeCalendarView(view)}
                      className={`px-3 py-1 rounded-md text-[13px] font-medium transition-colors ${
                        calendarView === view ? 'bg-canvas text-ink shadow-sm' : 'text-muted hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {calendarView === 'tira' ? (
              <ScheduleTira
                groups={selectedGroupObjects}
                previewGroups={preview}
                orderedCourseIds={allTrackedCourseIds}
                courseNames={courseNames}
                sinCrn={sinCrn}
                onCellClick={focusCourse}
              />
            ) : (
              <ScheduleCalendar
                groups={selectedGroupObjects}
                previewGroups={preview}
                rangeGroups={rangeGroups}
                orderedCourseIds={allTrackedCourseIds}
                courseNames={courseNames}
                sinCrn={sinCrn}
                onBlockClick={focusCourse}
              />
            )}
            {selectedPeriodo && !isLlevando && (
              <FinalExams
                periodo={selectedPeriodo}
                selectedGroups={selectedGroups}
                groupsByCourse={groupsByCourse}
                courseNames={courseNames}
              />
            )}
            </div>
          </div>
          <ScheduleSummary
            trackedCourseIds={allTrackedCourseIds}
            total={coursesWithGroups.length}
            selectedGroups={selectedGroups}
            selectedGroupObjects={selectedGroupObjects}
            planData={planData}
            courseNames={courseNames}
            sinCrn={sinCrn}
            downloading={downloading}
            onDownload={handleDownload}
            onCopyImage={isMobile ? handleCopyImage : undefined}
            onLlevar={isLlevando ? undefined : canLlevar ? handleLlevar : null}
          />
        </section>
      </div>

      {toast && (
        <div
          role="status"
          className="absolute inset-x-4 bottom-24 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-max md:max-w-[560px] md:bottom-28 z-40 flex items-center gap-4 rounded-xl bg-ink text-canvas pl-4 pr-2 py-2 shadow-lg"
        >
          <span className="flex-1 text-[13px]">{toast.message}</span>
          {toast.previous && (
            <button
              onClick={() => {
                restoreSelectedGroups(toast.previous!)
                setToast(null)
              }}
              className="text-[13px] font-medium text-primary hover:text-white px-2 py-1 rounded-md"
            >
              Deshacer
            </button>
          )}
          {toast.action && (
            <button
              onClick={toast.action.onClick}
              className="text-[13px] font-medium text-primary hover:text-white px-2 py-1 rounded-md"
            >
              {toast.action.label}
            </button>
          )}
          <button onClick={() => setToast(null)} aria-label="Cerrar aviso" className="text-canvas/60 hover:text-canvas px-1">
            ×
          </button>
        </div>
      )}
    </div>
  )
}

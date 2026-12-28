import { useEffect, useMemo, useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { useScheduleStore } from '../../store/scheduleStore'
import { horarioPeriodos } from '../../data/horariosLoader'
import { countExcluded } from '../../algorithms/excludedGroups'
import { clashingCourses } from '../../algorithms/scheduleAssign'
import { getCourseColor } from './coursePalette'
import type { ScheduleGroup, SelectedGroups } from '../../types/schedule'
import ScheduleCalendar from './ScheduleCalendar'
import ScheduleTira from './ScheduleTira'
import AutoPrefsPanel from './AutoPrefsPanel'
import ScheduleOptionsBar from './ScheduleOptionsBar'
import ScheduleSummary from './ScheduleSummary'
import MateriaSearchBar from './MateriaSearchBar'
import CourseGroupCard from './CourseGroupCard'
import { formatPeriodoLabel, formatScrapedDate, toTitleCase } from './format'
import { btnPrimary, btnSecondary, select } from '../ui/styles'

interface Props {
  onGoToPlan: () => void
}

interface Toast {
  message: string
  previous: SelectedGroups | null
}

export default function ScheduleTab({ onGoToPlan }: Props) {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)

  const selectedPeriodo = useScheduleStore((s) => s.selectedPeriodo)
  const groupsByCourse = useScheduleStore((s) => s.groupsByCourse)
  const selectedGroups = useScheduleStore((s) => s.selectedGroups)
  const schedulesByPeriodo = useScheduleStore((s) => s.schedulesByPeriodo)
  const manualCourseIdsByPeriodo = useScheduleStore((s) => s.manualCourseIdsByPeriodo)
  const setPeriodo = useScheduleStore((s) => s.setPeriodo)
  const selectGroup = useScheduleStore((s) => s.selectGroup)
  const clearGroup = useScheduleStore((s) => s.clearGroup)
  const removeManualCourse = useScheduleStore((s) => s.removeManualCourse)
  const autoAssign = useScheduleStore((s) => s.autoAssign)
  const excludedGroupsByPeriodo = useScheduleStore((s) => s.excludedGroupsByPeriodo)
  const setExcludedGroups = useScheduleStore((s) => s.setExcludedGroups)
  const includeAllGroups = useScheduleStore((s) => s.includeAllGroups)
  const restoreSelectedGroups = useScheduleStore((s) => s.restoreSelectedGroups)

  const [downloading, setDownloading] = useState(false)
  const [preview, setPreview] = useState<ScheduleGroup[] | null>(null)
  // Apertura manual de tarjetas; sin entrada, solo se abre la primera materia sin grupo.
  const [openOverride, setOpenOverride] = useState<Record<string, boolean>>({})
  const [mobileView, setMobileView] = useState<'list' | 'calendar'>('list')
  // Por defecto, el mismo formato que la tira de materias oficial de ITACA.
  const [calendarView, setCalendarView] = useState<'tira' | 'calendario'>('tira')
  const [toast, setToast] = useState<Toast | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 8000)
    return () => clearTimeout(t)
  }, [toast])

  const plannedCourseIds = useMemo(() => {
    if (!planData) return []
    return Object.keys(planData).filter((id) => userState[id]?.planeada)
  }, [planData, userState])

  const manualCourseIds = useMemo(
    () => (selectedPeriodo ? (manualCourseIdsByPeriodo[selectedPeriodo] ?? []) : []),
    [selectedPeriodo, manualCourseIdsByPeriodo],
  )

  const allTrackedCourseIds = useMemo(
    () => [...plannedCourseIds, ...manualCourseIds],
    [plannedCourseIds, manualCourseIds],
  )

  const courseNames = useMemo(() => {
    const names: Record<string, string> = {}
    for (const id of allTrackedCourseIds) {
      const itacaName = groupsByCourse[id]?.[0]?.nombre
      names[id] = planData?.[id]?.nombre ?? (itacaName ? toTitleCase(itacaName) : id)
    }
    return names
  }, [planData, allTrackedCourseIds, groupsByCourse])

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

  const excludedGroups = (selectedPeriodo && excludedGroupsByPeriodo[selectedPeriodo]) || {}
  const excludedCount = countExcluded(groupsByCourse, excludedGroups, allTrackedCourseIds)

  const coursesWithGroups = allTrackedCourseIds.filter((id) => (groupsByCourse[id]?.length ?? 0) > 0)
  const assignedCount = coursesWithGroups.filter((id) => selectedGroups[id]).length
  const firstUnassigned = coursesWithGroups.find((id) => !selectedGroups[id]) ?? null
  const isExpanded = (id: string) => openOverride[id] ?? id === firstUnassigned

  const hasClashes = useMemo(
    () => clashingCourses(selectedGroupObjects.filter((g) => allTrackedCourseIds.includes(g.courseId))).size > 0,
    [selectedGroupObjects, allTrackedCourseIds],
  )

  const periodo = horarioPeriodos.find((p) => p.slug === selectedPeriodo)

  const handleDownload = async () => {
    if (!selectedPeriodo) return
    const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
    if (schedules.length === 0) return
    setDownloading(true)
    try {
      const { downloadScheduleWorkbook } = await import('./scheduleExport')
      await downloadScheduleWorkbook(
        schedules,
        groupsByCourse,
        courseNames,
        allTrackedCourseIds,
        selectedPeriodo,
      )
    } finally {
      setDownloading(false)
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
                <span className="text-[12px] text-muted text-right" title="Fecha en que se leyeron los grupos">
                  {periodo.provisional ? 'Datos provisionales al' : 'Grupos del ITAM al'}{' '}
                  {formatScrapedDate(periodo.scrapedAt)}
                </span>
              )}
            </div>

            {periodo?.provisional && (
              <p className="rounded-lg bg-surface-card px-3 py-2.5 text-[12px] leading-snug text-body">
                <strong className="font-semibold text-ink">Aún no son los datos oficiales.</strong> Vienen de{' '}
                {periodo.fuente ? (
                  <a
                    href={periodo.fuente.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-active underline underline-offset-2"
                  >
                    {periodo.fuente.nombre}
                  </a>
                ) : (
                  'una fuente externa'
                )}{' '}
                y no traen CRN. Confirma grupos y horarios en el ITAM antes de inscribirte.
              </p>
            )}

            <ScheduleOptionsBar onRebuildFromScratch={() => runAutoAssign(true)} />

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

            <MateriaSearchBar trackedCourseIds={allTrackedCourseIds} />
          </div>

          {/* onMouseLeave: red de seguridad por si una fila se desmonta (tarjeta que se cierra al elegir) sin disparar su propio mouseleave. */}
          <div className="flex-1 p-3 md:p-4 space-y-2.5" onMouseLeave={() => setPreview(null)}>
            {allTrackedCourseIds.length === 0 ? (
              <div className="rounded-xl bg-canvas border border-dashed border-hairline p-5 text-center">
                <p className="font-serif text-xl text-ink">Aún no eliges materias para este semestre</p>
                <p className="mt-2 text-[13px] text-muted">
                  En tu plan de estudios, marca con <strong className="font-medium text-ink">→ Planeada</strong> las
                  materias que vas a llevar. También puedes agregar optativas con el buscador de arriba.
                </p>
                <button onClick={onGoToPlan} className={`${btnSecondary} mt-4`}>
                  Ir a mi plan de estudios
                </button>
              </div>
            ) : (
              allTrackedCourseIds.map((courseId) => {
                const course = planData[courseId]
                const expanded = isExpanded(courseId)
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
                    onExcludedChange={(crns) => {
                      setExcludedGroups(courseId, crns)
                      setOpenOverride((prev) => ({ ...prev, [courseId]: true }))
                      // "Deshacer" regresaría un grupo que se acaba de quitar.
                      setToast(null)
                    }}
                    isManual={manualCourseIds.includes(courseId)}
                    expanded={expanded}
                    onToggleExpand={() => setOpenOverride((prev) => ({ ...prev, [courseId]: !expanded }))}
                    onSelect={(crn) => {
                      selectGroup(courseId, crn)
                      // Al elegir, la tarjeta se cierra y se abre la siguiente materia pendiente.
                      setOpenOverride((prev) => ({ ...prev, [courseId]: false }))
                    }}
                    onClear={() => clearGroup(courseId)}
                    onRemove={() => removeManualCourse(courseId)}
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
          <div className="flex-1 overflow-auto p-3 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <p className="text-[13px] text-body">
                <span className="font-semibold text-ink">Periodo:</span>{' '}
                {periodo?.label ?? (selectedPeriodo ? formatPeriodoLabel(selectedPeriodo) : '')}
              </p>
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
                    onClick={() => setCalendarView(view)}
                    className={`px-3 py-1 rounded-md text-[13px] font-medium transition-colors ${
                      calendarView === view ? 'bg-canvas text-ink shadow-sm' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {calendarView === 'tira' ? (
              <ScheduleTira
                groups={selectedGroupObjects}
                previewGroups={preview}
                orderedCourseIds={allTrackedCourseIds}
                courseNames={courseNames}
                onCellClick={focusCourse}
              />
            ) : (
              <ScheduleCalendar
                groups={selectedGroupObjects}
                previewGroups={preview}
                rangeGroups={rangeGroups}
                orderedCourseIds={allTrackedCourseIds}
                courseNames={courseNames}
                onBlockClick={focusCourse}
              />
            )}
          </div>
          <ScheduleSummary
            trackedCourseIds={allTrackedCourseIds}
            selectedGroups={selectedGroups}
            selectedGroupObjects={selectedGroupObjects}
            planData={planData}
            courseNames={courseNames}
            provisional={periodo?.provisional ?? false}
            downloading={downloading}
            onDownload={handleDownload}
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
          <button onClick={() => setToast(null)} aria-label="Cerrar aviso" className="text-canvas/60 hover:text-canvas px-1">
            ×
          </button>
        </div>
      )}
    </div>
  )
}

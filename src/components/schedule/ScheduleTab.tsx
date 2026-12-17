import { useMemo, useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { useScheduleStore } from '../../store/scheduleStore'
import { groupsOverlap, groupByCrn, groupSessions } from '../../algorithms/scheduleOverlap'
import { horarioPeriodos, periodoConGruposDe } from '../../data/horariosLoader'
import { trackedCourseIds } from '../../algorithms/trackedCourses'
import { computeEnrollment } from '../../algorithms/enrollment'
import { getCourseColor } from './coursePalette'
import type { ScheduleGroup } from '../../types/schedule'
import ScheduleCalendar from './ScheduleCalendar'
import ScheduleOptionsBar from './ScheduleOptionsBar'
import MateriaSearchBar from './MateriaSearchBar'

export default function ScheduleTab() {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)

  const selectedPeriodo = useScheduleStore((s) => s.selectedPeriodo)
  const groupsByCourse = useScheduleStore((s) => s.groupsByCourse)
  const selectedGroups = useScheduleStore((s) => s.selectedGroups)
  const schedulesByPeriodo = useScheduleStore((s) => s.schedulesByPeriodo)
  const manualCourseIdsByPeriodo = useScheduleStore((s) => s.manualCourseIdsByPeriodo)
  const manualLlevandoIdsByPeriodo = useScheduleStore((s) => s.manualLlevandoIdsByPeriodo)
  const activeScheduleIdByPeriodo = useScheduleStore((s) => s.activeScheduleIdByPeriodo)
  const copyToLlevando = useScheduleStore((s) => s.copyToLlevando)
  const markLlevando = useCurriculumStore((s) => s.markLlevando)
  const setPeriodo = useScheduleStore((s) => s.setPeriodo)
  const selectGroup = useScheduleStore((s) => s.selectGroup)
  const clearGroup = useScheduleStore((s) => s.clearGroup)
  const removeManualCourse = useScheduleStore((s) => s.removeManualCourse)
  const autoAssign = useScheduleStore((s) => s.autoAssign)
  const [downloading, setDownloading] = useState(false)
  // Profesor(es) con los que se encontró cada materia agregada por búsqueda (no persiste).
  const [profesorPorMateria, setProfesorPorMateria] = useState<Record<string, string[]>>({})
  const sinCrn = horarioPeriodos.find((p) => p.slug === selectedPeriodo)?.sinCrn ?? false

  const schedules = selectedPeriodo ? (schedulesByPeriodo[selectedPeriodo] ?? []) : []
  const activeSchedule = schedules.find((s) => s.id === activeScheduleIdByPeriodo[selectedPeriodo ?? ''])
  const isLlevando = activeSchedule?.kind === 'llevando'
  const llevandoSchedule = schedules.find((s) => s.kind === 'llevando')

  const planeadasIds = useMemo(
    () => (planData ? Object.keys(planData).filter((id) => userState[id]?.planeada) : []),
    [planData, userState],
  )
  const llevandoIds = useMemo(
    () => (planData ? Object.keys(planData).filter((id) => userState[id]?.llevando) : []),
    [planData, userState],
  )

  const manualOpcionIds = selectedPeriodo ? (manualCourseIdsByPeriodo[selectedPeriodo] ?? []) : []
  const manualLlevandoIds = selectedPeriodo ? (manualLlevandoIdsByPeriodo[selectedPeriodo] ?? []) : []
  const manualCourseIds = isLlevando ? manualLlevandoIds : manualOpcionIds

  const allTrackedCourseIds = useMemo(
    () =>
      trackedCourseIds({
        kind: isLlevando ? 'llevando' : 'opcion',
        planeadas: planeadasIds,
        llevando: llevandoIds,
        manual: manualCourseIds,
        selectedGroups,
      }),
    [isLlevando, planeadasIds, llevandoIds, manualCourseIds, selectedGroups],
  )

  // Un solo orden de colores y nombres para todas las hojas del Excel.
  const exportCourseIds = useMemo(
    () =>
      Array.from(
        new Set([
          ...planeadasIds,
          ...llevandoIds,
          ...manualOpcionIds,
          ...manualLlevandoIds,
          ...schedules.flatMap((s) => Object.keys(s.selectedGroups)),
        ]),
      ),
    [planeadasIds, llevandoIds, manualOpcionIds, manualLlevandoIds, schedules],
  )

  const courseNames = useMemo(() => {
    const names: Record<string, string> = {}
    for (const id of [...allTrackedCourseIds, ...exportCourseIds]) {
      names[id] = planData?.[id]?.nombre ?? groupsByCourse[id]?.[0]?.nombre ?? id
    }
    return names
  }, [planData, allTrackedCourseIds, exportCourseIds, groupsByCourse])

  // Aviso de Llevando: ninguna de mis materias tiene grupos en este periodo.
  const llevandoSinGrupos = isLlevando && llevandoIds.length > 0 && llevandoIds.every((id) => !groupsByCourse[id]?.length)
  const periodoSugerido = llevandoSinGrupos ? periodoConGruposDe(llevandoIds, selectedPeriodo) : null

  const enrollment = useMemo(
    () =>
      !isLlevando && activeSchedule && llevandoSchedule && planData
        ? computeEnrollment(
            activeSchedule.selectedGroups,
            new Set(Object.keys(planData)),
            groupsByCourse,
            llevandoSchedule.selectedGroups,
            manualLlevandoIds,
          )
        : null,
    [isLlevando, activeSchedule, llevandoSchedule, planData, groupsByCourse, manualLlevandoIds],
  )
  const enrollCount = enrollment ? Object.keys(enrollment.nextGroups).length - Object.keys(llevandoSchedule?.selectedGroups ?? {}).length + enrollment.replaced.length : 0

  const handleLlevar = () => {
    if (!activeSchedule || !enrollment || !planData) return
    const n = enrollment.planCourses.length + enrollment.manualCourses.length
    const msg =
      `¿Llevar "${activeSchedule.name}"? Sus grupos se copian a la pestaña Llevando y ` +
      (enrollment.planCourses.length === 1
        ? '1 materia del plan se marca como Llevando.'
        : `${enrollment.planCourses.length} materias del plan se marcan como Llevando.`) +
      (enrollment.replaced.length > 0
        ? ` Se reemplazan los grupos que Llevando ya tenía de: ${enrollment.replaced.join(', ')}.`
        : '') +
      ' La opción se queda como está.'
    if (n === 0 || !window.confirm(msg)) return
    copyToLlevando(activeSchedule.id, Object.keys(planData))
    markLlevando(enrollment.planCourses)
  }

  const selectedGroupObjects: ScheduleGroup[] = useMemo(() => {
    // Un CRN puede traer varias filas (teoría + laboratorio) -- incluirlas todas.
    return Object.entries(selectedGroups).flatMap(
      ([courseId, crn]) => groupsByCourse[courseId]?.filter((g) => g.crn === crn) ?? [],
    )
  }, [selectedGroups, groupsByCourse])

  const handleDownload = async () => {
    if (!selectedPeriodo) return
    if (schedules.length === 0) return
    setDownloading(true)
    try {
      const { downloadScheduleWorkbook } = await import('./scheduleExport')
      await downloadScheduleWorkbook(
        schedules,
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

  if (!planData) {
    return (
      <div className="flex items-center justify-center h-full opacity-40 text-itam-dark text-sm">
        Selecciona un plan de estudios primero.
      </div>
    )
  }

  return (
    <div className="flex flex-col md:flex-row h-full overflow-y-auto md:overflow-hidden">
      <div className="w-full md:w-[420px] md:flex-shrink-0 overflow-visible md:overflow-y-auto border-b md:border-b-0 md:border-r border-itam-muted/40 bg-base-bone p-4">
        {horarioPeriodos.length > 1 && (
          <div className="mb-3">
            <label className="block text-xs font-semibold mb-1 text-itam-dark">Periodo</label>
            <select
              value={selectedPeriodo ?? ''}
              onChange={(e) => setPeriodo(e.target.value)}
              className="w-full text-xs border border-itam-muted/50 rounded p-2"
            >
              {horarioPeriodos.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <ScheduleOptionsBar />

        <button
          onClick={handleDownload}
          disabled={downloading}
          className="w-full mb-2 text-xs font-semibold rounded px-3 py-2 border disabled:opacity-50"
          style={{ borderColor: '#1E5E4B', color: '#1E5E4B' }}
        >
          {downloading ? 'Generando...' : 'Descargar horario (Excel)'}
        </button>

        {!isLlevando && (
          <button
            onClick={() => autoAssign(allTrackedCourseIds)}
            className="w-full mb-2 text-sm font-semibold rounded px-3 py-2"
            style={{ background: '#1E5E4B', color: '#FCFAF8' }}
          >
            Auto-asignar horario sin traslapes
          </button>
        )}

        {!isLlevando && (
          <button
            onClick={handleLlevar}
            disabled={!enrollment || enrollCount === 0}
            title="Copia los grupos elegidos a la pestaña Llevando y marca esas materias como Llevando"
            className="w-full mb-2 text-sm font-semibold rounded px-3 py-2 border disabled:opacity-40"
            style={{ borderColor: '#5762D5', color: '#5762D5' }}
          >
            ◐ Llevar este horario
          </button>
        )}

        {isLlevando && (
          <p className="text-xs mb-3 text-itam-dark opacity-70">
            Aquí armas el horario del semestre que estás cursando. Se llena con las materias marcadas como Llevando.
          </p>
        )}

        {llevandoSinGrupos && (
          <p className="text-xs mb-3 rounded p-2" style={{ background: '#E8EAFB', color: '#5762D5' }}>
            Ninguna de tus materias en Llevando tiene grupos en este periodo.
            {periodoSugerido && (
              <>
                {' '}
                Abre{' '}
                <button className="underline font-semibold" onClick={() => setPeriodo(periodoSugerido.slug)}>
                  {periodoSugerido.label}
                </button>
                .
              </>
            )}
          </p>
        )}

        <MateriaSearchBar
          trackedCourseIds={allTrackedCourseIds}
          onAdded={(id, profesores) => {
            if (profesores.length > 0) setProfesorPorMateria((prev) => ({ ...prev, [id]: profesores }))
          }}
        />

        {allTrackedCourseIds.length === 0 && (
          <p className="text-sm opacity-50 text-itam-dark">
            {isLlevando
              ? 'No tienes materias marcadas como "Llevando" ni agregadas por búsqueda.'
              : 'No tienes materias marcadas como "Planeada" ni agregadas por búsqueda.'}{' '}
            Márcalas en la pestaña de Plan de Estudios, o búscalas arriba (útil para optativas).
          </p>
        )}

        {allTrackedCourseIds.map((courseId) => {
          const course = planData?.[courseId]
          const groups = groupsByCourse[courseId] ?? []
          const selectedCrn = selectedGroups[courseId]
          const color = getCourseColor(courseId, allTrackedCourseIds)
          const isManual = manualCourseIds.includes(courseId)

          return (
            <div key={courseId} className="mb-4 pb-4 border-b border-itam-muted/30">
              <div className="flex items-center gap-2 mb-2">
                <span
                  className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                  style={{ background: color.bg }}
                  aria-hidden
                />
                <div className="flex-1">
                  <div className="text-xs font-mono opacity-50">{courseId}</div>
                  <div className="text-sm font-semibold text-itam-dark">{courseNames[courseId]}</div>
                  {course && course.coreqGroup.length > 0 && (
                    <div className="text-[10px] mt-0.5" style={{ color: '#8C5E58' }}>
                      ⚭ Correquisito — llevar junto con{' '}
                      {course.coreqGroup.map((id) => planData?.[id]?.nombre ?? id).join(', ')}
                    </div>
                  )}
                  {isManual && (
                    <div className="text-[10px] mt-0.5 opacity-60 text-itam-dark">
                      Agregada por búsqueda (no está en el plan de estudios)
                    </div>
                  )}
                </div>
                {isManual && (
                  <button
                    onClick={() => {
                      removeManualCourse(courseId)
                      setProfesorPorMateria(({ [courseId]: _quitada, ...rest }) => rest)
                    }}
                    title="Quitar"
                    className="text-xs opacity-60 hover:opacity-100 px-1"
                  >
                    ×
                  </button>
                )}
              </div>

              {groups.length === 0 ? (
                <p className="text-xs opacity-50 text-itam-dark">
                  Sin grupos programados para este periodo — usa el botón de arriba si crees que falta.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5">
                  {Array.from(groupByCrn(groups).entries()).map(([crn, rows]) => {
                    const isSelected = selectedCrn === crn
                    const hasConflict = rows.some((row) =>
                      selectedGroupObjects.some((g) => g.courseId !== courseId && groupsOverlap(g, row)),
                    )
                    const first = rows[0]
                    const esTuProfesor = rows.some((r) => profesorPorMateria[courseId]?.includes(r.profesor))

                    return (
                      <label
                        key={crn}
                        className="flex items-start gap-2 text-xs rounded px-2 py-1.5 cursor-pointer"
                        style={{
                          border: hasConflict
                            ? '2px dashed #8C5E58'
                            : isSelected
                              ? `1px solid ${color.bg}`
                              : '1px solid #8CA699',
                          background: isSelected ? color.bg : 'transparent',
                          color: isSelected ? color.text : hasConflict ? '#8C5E58' : '#0D3B2E',
                        }}
                      >
                        <input
                          type="radio"
                          name={`group-${courseId}`}
                          checked={isSelected}
                          onClick={() => (isSelected ? clearGroup(courseId) : selectGroup(courseId, crn))}
                          onChange={() => {}}
                          className="mt-0.5"
                        />
                        <span>
                          Grupo {first.grupo}
                          {!sinCrn && ` · CRN ${crn}`}
                          {esTuProfesor && <strong> · Tu profesor</strong>}
                          {groupSessions(rows).map((session, i) => (
                            <div key={i}>
                              {session.horario} {session.dias} · {session.salon}{' '}
                              <span className="opacity-70">{session.profesores.join(' / ')}</span>
                            </div>
                          ))}
                          {hasConflict && (
                            <>
                              <br />
                              <strong>Traslapa con tu selección actual</strong>
                            </>
                          )}
                        </span>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex-1 overflow-visible md:overflow-auto">
        <ScheduleCalendar
          groups={selectedGroupObjects}
          orderedCourseIds={allTrackedCourseIds}
          courseNames={courseNames}
        />
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { useScheduleStore } from '../../store/scheduleStore'
import { groupsOverlap, groupByCrn, groupSessions } from '../../algorithms/scheduleOverlap'
import { horarioPeriodos } from '../../data/horariosLoader'
import { trackedCourseIds } from '../../algorithms/trackedCourses'
import { computeEnrollment } from '../../algorithms/enrollment'
import { getCourseColor } from './coursePalette'
import type { ScheduleGroup } from '../../types/schedule'
import ScheduleCalendar from './ScheduleCalendar'
import ScheduleOptionsBar from './ScheduleOptionsBar'
import MateriaSearchBar from './MateriaSearchBar'
import ScheduleChangesBanner from './ScheduleChangesBanner'
import FinalExams from './FinalExams'
import FinalsSection from './FinalsSection'
import { useIsMobile } from '../mobile/useIsMobile'
import { TEMPORADAS_FINALES, type TemporadaFinales } from '../../data/finales'
import SemesterPrompt from './SemesterPrompt'
import { promptSemestre } from '../../algorithms/semestre'
import { loadExamenesForPeriodo } from '../../data/examenesLoader'

interface Props {
  /** 'llevando' = pestaña "Este semestre"; 'opciones' = "Planear Horario". Cada una con su propio periodo. */
  mode: 'llevando' | 'opciones'
  /** Temporada de finales vigente; solo se pasa a "Este semestre". */
  temporada?: TemporadaFinales | null
  ahora?: string
}

export default function ScheduleTab({ mode, temporada, ahora }: Props) {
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
  const { copyToLlevando, autoAssign } = store

  const [downloading, setDownloading] = useState(false)
  // Profesor(es) con los que se encontró cada materia agregada por búsqueda (no persiste).
  const [profesorPorMateria, setProfesorPorMateria] = useState<Record<string, string[]>>({})
  const sinCrn = horarioPeriodos.find((p) => p.slug === selectedPeriodo)?.sinCrn ?? false

  const schedules = useMemo(
    () => (isLlevando ? [] : selectedPeriodo ? (store.schedulesByPeriodo[selectedPeriodo] ?? []) : []),
    [isLlevando, selectedPeriodo, store.schedulesByPeriodo],
  )
  const activeSchedule = schedules.find((s) => s.id === store.activeScheduleIdByPeriodo[selectedPeriodo ?? ''])

  const planeadasIds = useMemo(
    () => (planData ? Object.keys(planData).filter((id) => userState[id]?.planeada) : []),
    [planData, userState],
  )
  const llevandoIds = useMemo(
    () => (planData ? Object.keys(planData).filter((id) => userState[id]?.llevando) : []),
    [planData, userState],
  )

  const manualOpcionIds = store.selectedPeriodo ? (store.manualCourseIdsByPeriodo[store.selectedPeriodo] ?? []) : []
  const manualCourseIds = isLlevando ? store.llevandoManualIds : manualOpcionIds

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
      isLlevando
        ? allTrackedCourseIds
        : Array.from(
            new Set([...planeadasIds, ...manualOpcionIds, ...schedules.flatMap((s) => Object.keys(s.selectedGroups))]),
          ),
    [isLlevando, allTrackedCourseIds, planeadasIds, manualOpcionIds, schedules],
  )

  const courseNames = useMemo(() => {
    const names: Record<string, string> = {}
    for (const id of [...allTrackedCourseIds, ...exportCourseIds]) {
      names[id] = planData?.[id]?.nombre ?? groupsByCourse[id]?.[0]?.nombre ?? id
    }
    return names
  }, [planData, allTrackedCourseIds, exportCourseIds, groupsByCourse])

  // "Llevar este horario": si Llevando está en otro periodo, se reemplaza por completo.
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
    [isLlevando, activeSchedule, planData, store.groupsByCourse, samePeriodo, store.llevandoSelectedGroups, store.llevandoManualIds],
  )
  const enrollCount = enrollment ? enrollment.planCourses.length + enrollment.manualCourses.length : 0

  const handleLlevar = () => {
    if (!activeSchedule || !enrollment || !planData) return
    const n = enrollCount
    const periodoLabel = horarioPeriodos.find((p) => p.slug === store.selectedPeriodo)?.label ?? store.selectedPeriodo
    const msg =
      `¿Llevar "${activeSchedule.name}"? Sus grupos se copian a "Este semestre" y ` +
      (enrollment.planCourses.length === 1
        ? '1 materia del plan se marca como Llevando.'
        : `${enrollment.planCourses.length} materias del plan se marcan como Llevando.`) +
      (samePeriodo
        ? ''
        : ` Este semestre estaba en otro periodo: pasa a ${periodoLabel} y sus grupos actuales se reemplazan.`) +
      (enrollment.replaced.length > 0
        ? ` Se reemplazan los grupos que ya tenía de: ${enrollment.replaced.join(', ')}.`
        : '') +
      ' La opción se queda como está.'
    if (n === 0 || !window.confirm(msg)) return
    copyToLlevando(activeSchedule.id, Object.keys(planData))
    markLlevando(enrollment.planCourses)
  }

  // Lo que revisa el aviso de cambios: Este semestre, o todas las Opciones del periodo.
  const selections = useMemo(
    () =>
      isLlevando ? Object.entries(selectedGroups) : schedules.flatMap((s) => Object.entries(s.selectedGroups)),
    [isLlevando, selectedGroups, schedules],
  )
  const scrapedAt = horarioPeriodos.find((p) => p.slug === selectedPeriodo)?.scrapedAt

  const selectedGroupObjects: ScheduleGroup[] = useMemo(() => {
    // Un CRN puede traer varias filas (teoría + laboratorio) -- incluirlas todas.
    return Object.entries(selectedGroups).flatMap(
      ([courseId, crn]) => groupsByCourse[courseId]?.filter((g) => g.crn === crn) ?? [],
    )
  }, [selectedGroups, groupsByCourse])

  const handleDownload = async () => {
    if (!selectedPeriodo) return
    const toExport = isLlevando
      ? [{ id: 'llevando', name: 'Este semestre', selectedGroups }]
      : schedules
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
      <div className="flex items-center justify-center h-full opacity-40 text-itam-dark text-sm">
        Selecciona un plan de estudios primero.
      </div>
    )
  }

  return (
    <div className="flex flex-col md:flex-row h-full overflow-y-auto md:overflow-hidden">
      {/* En teléfono va antes del sidebar; en escritorio, arriba del calendario. */}
      {isMobile && finales && <div className="flex-shrink-0">{finales}</div>}
      <div className={`${isLlevando ? 'order-2 md:order-none ' : ''}w-full md:w-[420px] md:flex-shrink-0 overflow-visible md:overflow-y-auto border-b md:border-b-0 md:border-r border-itam-muted/40 bg-base-bone p-4`}>
        {horarioPeriodos.length > 1 && (
          <div className="mb-3">
            <label className="block text-xs font-semibold mb-1 text-itam-dark">Periodo</label>
            <select
              value={selectedPeriodo ?? ''}
              onChange={(e) => setPeriodo(e.target.value)}
              className="w-full text-base md:text-xs border border-itam-muted/50 rounded p-2"
            >
              {horarioPeriodos.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {scrapedAt && (
          <p className="text-[10px] mb-3 text-itam-dark opacity-60">
            Datos al{' '}
            {new Date(scrapedAt).toLocaleDateString('es-MX', { dateStyle: 'long', timeZone: 'America/Mexico_City' })}
          </p>
        )}

        {selectedPeriodo && (
          <ScheduleChangesBanner periodo={selectedPeriodo} selections={selections} groupsByCourse={groupsByCourse} />
        )}

        {!isLlevando && <ScheduleOptionsBar />}

        <div className="flex flex-wrap gap-2 mb-2">
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex-1 text-xs font-semibold rounded px-3 py-2 border disabled:opacity-50"
            style={{ borderColor: '#1E5E4B', color: '#1E5E4B' }}
          >
            {downloading ? 'Generando...' : 'Descargar horario (Excel)'}
          </button>
          {semestre && <SemesterPrompt prompt={semestre} />}
        </div>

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
            title="Copia los grupos elegidos a Este semestre y marca esas materias como Llevando"
            className="w-full mb-2 text-sm font-semibold rounded px-3 py-2 border disabled:opacity-40"
            style={{ borderColor: '#5762D5', color: '#5762D5' }}
          >
            ◐ Llevar este horario
          </button>
        )}

        {isLlevando && (
          <p className="text-xs mb-3 text-itam-dark opacity-70">
            Aquí armas el horario del semestre que estás cursando, con su propio periodo. Se llena con las materias marcadas como Llevando.
          </p>
        )}

        <MateriaSearchBar
          trackedCourseIds={allTrackedCourseIds}
          groupsByCourse={groupsByCourse}
          onAdd={isLlevando ? store.addLlevandoManual : store.addManualCourse}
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

      <div className={`${isLlevando ? 'order-1 md:order-none border-b md:border-b-0 border-itam-muted/40 ' : ''}flex-1 overflow-visible md:overflow-auto`}>
        {!isMobile && finales}
        <ScheduleCalendar
          groups={selectedGroupObjects}
          orderedCourseIds={allTrackedCourseIds}
          courseNames={courseNames}
        />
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
  )
}

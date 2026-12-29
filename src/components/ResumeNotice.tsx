import { useState } from 'react'
import { useCurriculumStore } from '../store/curriculumStore'
import { useScheduleStore } from '../store/scheduleStore'
import { areaDisplayName, parseFilename, programNames } from '../data/planIndex'
import { horarioPeriodos } from '../data/horariosLoader'
import { formatPeriodoLabel } from './schedule/format'
import { formatLastActivity, previousActivityAt } from '../lib/lastActivity'
import { trackEvent } from '../lib/analytics'
import { btnGhost, btnPrimary } from './ui/styles'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * Aviso al abrir la página cuando el navegador ya tenía avance guardado: le dice al
 * alumno qué se recuperó (plan, materias marcadas, horario) para que no se confunda
 * al ver materias y grupos que eligió en otra visita. Se muestra una vez por carga
 * de página; nunca después de elegir plan en esta misma visita.
 */
interface Props {
  /** Después de "Empezar de cero": `App.tsx` regresa a la pantalla de bienvenida. */
  onStartOver: () => void
}

export default function ResumeNotice({ onStartOver }: Props) {
  // Se decide una sola vez, con el estado tal como se rehidrató de LocalStorage.
  const [visible, setVisible] = useState(() => Boolean(useCurriculumStore.getState().activePlan))

  const activePlan = useCurriculumStore((s) => s.activePlan)
  const userState = useCurriculumStore((s) => s.userState)
  const clearPlan = useCurriculumStore((s) => s.clearPlan)
  const selectedPeriodo = useScheduleStore((s) => s.selectedPeriodo)
  const schedulesByPeriodo = useScheduleStore((s) => s.schedulesByPeriodo)
  const activeScheduleIdByPeriodo = useScheduleStore((s) => s.activeScheduleIdByPeriodo)
  const clearAllSchedules = useScheduleStore((s) => s.clearAllSchedules)

  if (!visible || !activePlan) return null

  const meta = parseFilename(activePlan)
  const states = Object.values(userState)
  const aprobadas = states.filter((u) => u.aprobada).length
  const planeadas = states.filter((u) => u.planeada).length
  const llevando = states.filter((u) => u.llevando).length

  const schedules = selectedPeriodo ? (schedulesByPeriodo[selectedPeriodo] ?? []) : []
  const activeSchedule = schedules.find((s) => s.id === activeScheduleIdByPeriodo[selectedPeriodo ?? ''])
  const conGrupo = activeSchedule ? Object.keys(activeSchedule.selectedGroups).length : 0
  const periodoLabel = (slug: string | null) => {
    const periodo = horarioPeriodos.find((p) => p.slug === slug)
    return periodo ? formatPeriodoLabel(periodo.label) : ''
  }
  // Al salir un periodo nuevo la página se abre en ese: avisar que el horario anterior sigue ahí.
  const otroPeriodo = horarioPeriodos.find(
    (p) =>
      p.slug !== selectedPeriodo &&
      (schedulesByPeriodo[p.slug] ?? []).some((s) => Object.keys(s.selectedGroups).length > 0),
  )

  const lines = [
    <>
      <strong className="font-medium text-ink">Plan:</strong> {programNames[meta.program] ?? meta.program}
      {meta.area ? ` · Área: ${areaDisplayName(meta.area)}` : ''} ({meta.program}-{meta.letter})
    </>,
    aprobadas + llevando + planeadas > 0 ? (
      <>
        <strong className="font-medium text-ink">Materias:</strong> {plural(aprobadas, 'aprobada', 'aprobadas')}
        {llevando > 0 && `, ${llevando} llevando`} y {plural(planeadas, 'planeada', 'planeadas')}
      </>
    ) : (
      <>
        <strong className="font-medium text-ink">Materias:</strong> aún no marcas ninguna
      </>
    ),
  ]
  if (activeSchedule && conGrupo > 0) {
    lines.push(
      <>
        <strong className="font-medium text-ink">Horario «{activeSchedule.name}»:</strong>{' '}
        {plural(conGrupo, 'materia', 'materias')} con grupo elegido en {periodoLabel(selectedPeriodo)}
        {schedules.length > 1
          ? ` (tienes ${plural(schedules.length - 1, 'opción más guardada', 'opciones más guardadas')})`
          : ''}
      </>,
    )
  } else if (otroPeriodo) {
    lines.push(
      <>
        <strong className="font-medium text-ink">Horarios:</strong> ya puedes armar el de {periodoLabel(selectedPeriodo)}.
        El de {periodoLabel(otroPeriodo.slug)} sigue guardado; cambia de periodo en «Planear horario»
      </>,
    )
  }

  const dismiss = () => {
    trackEvent('/resume/dismiss', '')
    setVisible(false)
  }

  const startOver = () => {
    if (
      !window.confirm(
        '¿Empezar de cero? Se borrará todo lo guardado en este navegador: tu carrera, tus materias aprobadas y planeadas y tus horarios. No se puede deshacer.',
      )
    ) {
      return
    }
    clearPlan()
    clearAllSchedules()
    trackEvent('/resume/reset', '')
    setVisible(false)
    onStartOver()
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed z-40 inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] md:inset-x-auto md:right-6 md:bottom-6 md:w-[400px] rounded-xl bg-canvas border border-hairline shadow-[0_12px_32px_rgba(20,20,19,0.16)] p-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-full bg-surface-card text-primary flex items-center justify-center"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
            <path d="M3 12a9 9 0 1 0 3-6.7" />
            <polyline points="3 3 3 9 9 9" />
          </svg>
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-serif text-[22px] leading-tight text-ink">Retomamos donde lo dejaste</p>
          <p className="mt-1 text-[13px] text-body">
            Esto quedó guardado en este navegador
            {previousActivityAt ? ` desde tu último cambio (${formatLastActivity(previousActivityAt)})` : ''}:
          </p>
          <ul className="mt-2 space-y-1 text-[13px] text-body">
            {lines.map((line, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden className="text-primary">•</span>
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button onClick={dismiss} className={`${btnPrimary} !h-9`}>
              Entendido
            </button>
            <button onClick={startOver} className={btnGhost}>
              Empezar de cero
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

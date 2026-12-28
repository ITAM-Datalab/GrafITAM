import { useMemo } from 'react'
import { useCurriculumStore } from '../store/curriculumStore'
import Popover, { MenuItem } from './ui/Popover'
import { btnIcon, btnPrimary } from './ui/styles'

interface Props {
  onGoToSchedule: () => void
}

/**
 * Barra de la pestaña "Plan de estudios": progreso de créditos, toggle
 * "Disponibles", menú con "Reiniciar" y el puente hacia "Planear horario".
 */
export default function PlanToolbar({ onGoToSchedule }: Props) {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const resetPlan = useCurriculumStore((s) => s.resetPlan)
  const showAvailable = useCurriculumStore((s) => s.showAvailable)
  const toggleShowAvailable = useCurriculumStore((s) => s.toggleShowAvailable)

  const { creditProgress, plannedCount } = useMemo(() => {
    let total = 0
    let approved = 0
    let planned = 0
    for (const [id, course] of Object.entries(planData ?? {})) {
      total += course.creditos
      if (userState[id]?.aprobada) approved += course.creditos
      if (userState[id]?.planeada) planned += 1
    }
    const pct = total > 0 ? Math.round((approved / total) * 100) : 0
    return { creditProgress: { total, approved, pct }, plannedCount: planned }
  }, [planData, userState])

  if (!planData) return null

  return (
    // relative z-20: backdrop-blur crea un stacking context propio; sin z-index, el canvas de
    // ReactFlow (que viene después en el DOM) se pinta encima del menú "⋯" y se roba los clics.
    <div className="relative z-20 flex flex-wrap items-center gap-x-5 gap-y-2 px-4 md:px-6 py-2.5 bg-canvas/95 backdrop-blur border-b border-hairline">
      <div className="flex items-center gap-3 min-w-[200px]">
        <div className="w-28 md:w-40 h-1.5 rounded-full bg-surface-strong overflow-hidden" aria-hidden>
          <div className="h-full rounded-full bg-itam-core" style={{ width: `${creditProgress.pct}%` }} />
        </div>
        <span className="text-[13px] text-body whitespace-nowrap">
          <strong className="font-semibold text-ink">{creditProgress.approved}</strong> / {creditProgress.total}{' '}
          créditos aprobados · {creditProgress.pct}%
        </span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={showAvailable}
        onClick={toggleShowAvailable}
        className="flex items-center gap-2 text-[13px] text-body select-none rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <span
          aria-hidden
          className={`relative inline-block w-8 h-[18px] rounded-full transition-colors ${showAvailable ? 'bg-success' : 'bg-surface-strong'}`}
        >
          <span
            className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${showAvailable ? 'left-[16px]' : 'left-[2px]'}`}
          />
        </span>
        Resaltar las que ya puedo cursar
      </button>

      <div className="flex items-center gap-2 ml-auto">
        {plannedCount === 0 ? (
          <span className="hidden sm:inline text-[13px] text-muted">
            Marca con <strong className="font-medium text-ink">→ Planeada</strong> lo que llevarás este semestre
          </span>
        ) : (
          <button onClick={onGoToSchedule} className={`${btnPrimary} !h-9`}>
            Armar mi horario
            <span className="rounded-full bg-white/25 px-2 text-[12px] leading-5">{plannedCount}</span>
            <span aria-hidden>→</span>
          </button>
        )}

        <Popover
          triggerLabel="Más opciones"
          triggerClassName={btnIcon}
          panelClassName="w-64 p-1"
          trigger={() => <span className="text-lg leading-none">⋯</span>}
        >
          {(close) => (
            <MenuItem
              danger
              onClick={() => {
                close()
                if (window.confirm('¿Borrar todas tus materias aprobadas y planeadas de este plan? No se puede deshacer.')) {
                  resetPlan()
                }
              }}
            >
              Reiniciar plan (borrar aprobadas y planeadas)
            </MenuItem>
          )}
        </Popover>
      </div>
    </div>
  )
}

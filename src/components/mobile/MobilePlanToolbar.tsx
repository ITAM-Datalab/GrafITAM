import { useMemo } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { approveLlevandoMessage, computeCreditProgress } from '../../algorithms/creditProgress'

export type PlanView = 'lista' | 'grafo'

interface Props {
  view: PlanView
  onViewChange: (view: PlanView) => void
}

/**
 * Controles del Plan en móvil: alterna Lista | Grafo y trae "Disponibles" y "Aprobar las que
 * llevo", que en escritorio viven en `PlanToolbar` (esa barra no se monta en móvil).
 */
export default function MobilePlanToolbar({ view, onViewChange }: Props) {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const showAvailable = useCurriculumStore((s) => s.showAvailable)
  const toggleShowAvailable = useCurriculumStore((s) => s.toggleShowAvailable)
  const approveLlevando = useCurriculumStore((s) => s.approveLlevando)

  const materiasLlevando = useMemo(
    () => (planData ? computeCreditProgress(planData, userState).materiasLlevando : 0),
    [planData, userState],
  )

  if (!planData) return null

  const handleApproveLlevando = () => {
    if (!window.confirm(approveLlevandoMessage(materiasLlevando))) return
    approveLlevando()
  }

  return (
    <div className="flex-shrink-0 flex flex-wrap items-center gap-2 px-3 py-2 bg-canvas border-b border-hairline">
      <div role="group" aria-label="Vista del plan" className="flex gap-1 rounded-lg bg-surface-soft p-1">
        {(['lista', 'grafo'] as const).map((v) => (
          <button
            key={v}
            onClick={() => onViewChange(v)}
            aria-pressed={view === v}
            className={`min-h-[40px] px-4 text-sm font-medium rounded-md ${view === v ? 'bg-canvas text-ink shadow-sm' : 'text-muted'}`}
          >
            {v === 'lista' ? 'Lista' : 'Grafo'}
          </button>
        ))}
      </div>
      <button
        onClick={toggleShowAvailable}
        aria-pressed={showAvailable}
        className={`min-h-[40px] px-4 text-sm font-medium rounded-lg border transition-colors ${
          showAvailable ? 'bg-[#15803D] border-[#15803D] text-white' : 'border-hairline text-ink'
        }`}
      >
        Las que ya puedo cursar
      </button>
      {materiasLlevando > 0 && (
        <button
          onClick={handleApproveLlevando}
          className="min-h-[40px] px-4 text-sm font-medium rounded-lg border border-llevando/40 text-llevando"
        >
          Aprobar las que llevo
        </button>
      )}
    </div>
  )
}

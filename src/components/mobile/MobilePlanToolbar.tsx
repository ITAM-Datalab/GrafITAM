import { useMemo } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { approveLlevandoMessage, computeCreditProgress } from '../../algorithms/creditProgress'

/**
 * Controles del Plan que en escritorio viven en `PlanSelector` ("Disponibles" y
 * "Aprobar las que llevo"); en móvil ese encabezado se reemplaza, así que se muestran aquí.
 */
export default function MobilePlanToolbar() {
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
    <div className="flex-shrink-0 flex flex-wrap gap-2 px-3 py-2 bg-base-cream border-b border-itam-muted/40">
      <button
        onClick={toggleShowAvailable}
        aria-pressed={showAvailable}
        className="min-h-[40px] px-4 text-sm rounded-full border transition-colors"
        style={{
          background: showAvailable ? '#22C55E' : 'transparent',
          color: showAvailable ? '#fff' : '#3E2723',
          borderColor: showAvailable ? '#22C55E' : '#DDD4A8',
          fontWeight: showAvailable ? 600 : 400,
        }}
      >
        Disponibles
      </button>
      {materiasLlevando > 0 && (
        <button
          onClick={handleApproveLlevando}
          className="min-h-[40px] px-4 text-sm rounded-full border"
          style={{ color: '#5762D5', borderColor: '#5762D5' }}
        >
          Aprobar las que llevo
        </button>
      )}
    </div>
  )
}

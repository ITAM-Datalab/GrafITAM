import { useMemo } from 'react'
import { buildPlanFilename, programNames } from '../data/planIndex'
import { useCurriculumStore } from '../store/curriculumStore'
import PlanSearchBar from './PlanSearchBar'
import type { PlanMeta } from '../types/curriculum'

interface Props {
  /** Se llama justo después de cargar el plan elegido en el buscador. */
  onPlanSelected?: () => void
}

export default function PlanSelector({ onPlanSelected }: Props = {}) {
  const activePlan = useCurriculumStore((s) => s.activePlan)

  const loadPlan = useCurriculumStore((s) => s.loadPlan)
  const resetPlan = useCurriculumStore((s) => s.resetPlan)
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const showAvailable = useCurriculumStore((s) => s.showAvailable)
  const toggleShowAvailable = useCurriculumStore((s) => s.toggleShowAvailable)
  const approveLlevando = useCurriculumStore((s) => s.approveLlevando)

  const handleSearchSelect = (meta: PlanMeta) => {
    loadPlan(buildPlanFilename(meta.program, meta.letter, meta.area))
    onPlanSelected?.()
  }

  const activePlanLabel = activePlan?.replace('-plan-estudios.json', '') ?? null
  const activeProgramName = activePlanLabel ? programNames[activePlanLabel.split('-')[0]] : undefined

  const creditProgress = useMemo(() => {
    if (!planData) return null
    let total = 0, approved = 0, llevando = 0, materiasLlevando = 0
    for (const [id, course] of Object.entries(planData)) {
      total += course.creditos
      if (userState[id]?.aprobada) approved += course.creditos
      if (userState[id]?.llevando) {
        llevando += course.creditos
        materiasLlevando++
      }
    }
    const pct = total > 0 ? Math.round((approved / total) * 100) : 0
    return { total, approved, pct, llevando, materiasLlevando }
  }, [planData, userState])

  const handleApproveLlevando = () => {
    const n = creditProgress?.materiasLlevando ?? 0
    const mensaje =
      n === 1
        ? 'Se marcará como Aprobada la materia que estás llevando. Si no la pasaste, cancela y cámbiala primero.'
        : `Se marcarán como Aprobadas las ${n} materias que estás llevando. Si no pasaste alguna, cancela y cámbiala primero.`
    if (!window.confirm(mensaje)) return
    approveLlevando()
  }

  return (
    <div className="flex flex-col gap-2 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center md:gap-3 px-4 py-2.5 bg-base-cream border-b border-itam-muted/40">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-semibold text-sm" style={{ color: '#0D3B2E' }}>
          Plan de Estudios
        </span>

        <PlanSearchBar onSelect={handleSearchSelect} />

        {activePlanLabel && (
          <>
            <span
              className="text-xs font-mono bg-base-bone border border-itam-muted/40 px-2 py-0.5 rounded"
              style={{ color: '#0D3B2E' }}
            >
              {activePlanLabel}
              {activeProgramName && ` · ${activeProgramName}`}
            </span>
            <button
              onClick={resetPlan}
              className="text-xs underline opacity-60 hover:opacity-100"
              style={{ color: '#0D3B2E' }}
            >
              Reiniciar
            </button>
          </>
        )}
      </div>

      {creditProgress && (
        <span
          className="text-center text-xs font-medium"
          style={{ color: '#0D3B2E' }}
        >
          {creditProgress.approved} / {creditProgress.total} cr. ({creditProgress.pct}%)
          {creditProgress.materiasLlevando > 0 && (
            <span style={{ color: '#5762D5' }}> · +{creditProgress.llevando} llevando</span>
          )}
        </span>
      )}

      {creditProgress && (
        <div className="flex flex-wrap justify-center md:justify-end gap-2">
          {creditProgress.materiasLlevando > 0 && (
            <button
              onClick={handleApproveLlevando}
              className="text-xs px-3 py-0.5 rounded-full border transition-colors"
              style={{ color: '#5762D5', borderColor: '#5762D5' }}
            >
              Aprobar las que llevo
            </button>
          )}
          <button
            onClick={toggleShowAvailable}
            className="text-xs px-3 py-0.5 rounded-full border transition-colors"
            style={{
              background: showAvailable ? '#22C55E' : 'transparent',
              color: showAvailable ? '#fff' : '#3E2723',
              borderColor: showAvailable ? '#22C55E' : '#DDD4A8',
              fontWeight: showAvailable ? 600 : 400,
            }}
          >
            Disponibles
          </button>
        </div>
      )}
    </div>
  )
}

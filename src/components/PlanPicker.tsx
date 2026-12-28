import {
  areaDisplayName,
  areasByPlan,
  buildPlanFilename,
  parseFilename,
  sharedSemestersByPlan,
  type PlanKind,
} from '../data/planIndex'
import { useCurriculumStore } from '../store/curriculumStore'
import { trackEvent } from '../lib/analytics'
import PlanSearchBar from './PlanSearchBar'
import { eyebrow } from './ui/styles'

const SEARCHES: { kind: PlanKind; label: string; placeholder: string }[] = [
  { kind: 'individual', label: 'Carrera', placeholder: 'Ej. economía, actuaría, CDA-B…' },
  { kind: 'conjunto', label: 'Plan conjunto', placeholder: 'Ej. economía y ciencia política…' },
]

interface Props {
  /** Se llama después de cargar el plan o área elegidos. */
  onDone: () => void
  /** Resultados en el flujo normal (hoja a pantalla completa en móvil). */
  inline?: boolean
}

/**
 * Cambiar de plan: las áreas de concentración del plan actual (si tiene) y los dos buscadores.
 * Usa `switchPlan`, que conserva lo marcado cuando solo cambia el área.
 */
export default function PlanPicker({ onDone, inline = false }: Props) {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const switchPlan = useCurriculumStore((s) => s.switchPlan)

  const active = activePlan ? parseFilename(activePlan) : null
  const activeKey = active ? `${active.program}-${active.letter}` : ''
  const areas = areasByPlan[activeKey] ?? []
  const shared = sharedSemestersByPlan[activeKey] ?? 0

  return (
    <div className="space-y-3">
      {active?.area && areas.length > 1 && (
        <div className="pb-3 border-b border-hairline">
          <div className={eyebrow}>Tu área de concentración</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {areas.map((area) => {
              const isActive = area === active.area
              return (
                <button
                  key={area}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    if (isActive) return
                    const filename = buildPlanFilename(active.program, active.letter, area)
                    switchPlan(filename)
                    trackEvent('/plan/area-change', filename.replace('-plan-estudios.json', ''))
                    onDone()
                  }}
                  className={`px-3 py-2 md:py-1.5 rounded-full text-[13px] font-medium border transition-colors ${
                    isActive
                      ? 'bg-primary border-primary text-white'
                      : 'border-hairline text-ink hover:border-primary hover:bg-surface-soft'
                  }`}
                >
                  {areaDisplayName(area)}
                </button>
              )
            })}
          </div>
          {shared >= 2 && (
            <p className="mt-2 text-[12px] text-muted">
              Del 1º al {shared}º semestre las materias son iguales en todas las áreas: al cambiar de área se conserva
              lo que ya marcaste en esos semestres.
            </p>
          )}
        </div>
      )}

      <div className={eyebrow}>{active ? 'Cambiar de carrera o generación' : 'Elige tu carrera y generación'}</div>
      {SEARCHES.map(({ kind, label, placeholder }) => (
        <div key={kind}>
          <div className="text-[12px] font-medium text-body mb-1">{label}</div>
          <PlanSearchBar
            kind={kind}
            placeholder={placeholder}
            inline={inline}
            onSelect={(meta) => {
              switchPlan(buildPlanFilename(meta.program, meta.letter, meta.area))
              onDone()
            }}
          />
        </div>
      ))}
      <p className="text-[12px] text-muted">También puedes buscar por código (CDA-B) o por generación (2021).</p>
    </div>
  )
}

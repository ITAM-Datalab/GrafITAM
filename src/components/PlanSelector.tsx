import { useCurriculumStore } from '../store/curriculumStore'
import { planTitle } from '../data/planTitle'
import PlanPicker from './PlanPicker'
import Popover from './ui/Popover'

interface Props {
  /** Se llama cada vez que el usuario carga un plan desde este selector. */
  onPlanSelected?: () => void
}

/** Chip del plan activo en el encabezado de escritorio; al hacer clic abre `PlanPicker`. */
export default function PlanSelector({ onPlanSelected }: Props) {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const title = activePlan ? planTitle(activePlan) : null

  return (
    <Popover
      align="right"
      className="min-w-0"
      triggerLabel="Cambiar plan de estudios"
      triggerClassName="flex items-center gap-2 w-full max-w-[260px] lg:max-w-[340px] text-left rounded-lg border border-hairline bg-canvas hover:bg-surface-soft px-3 py-1.5 transition-colors"
      panelClassName="w-[420px] p-4"
      trigger={(open) => (
        <>
          <span className="min-w-0">
            <span className="block text-[13px] font-medium text-ink truncate">
              {title?.name ?? 'Elige tu plan de estudios'}
            </span>
            {title && <span className="block text-[11px] text-muted truncate">{title.detail}</span>}
          </span>
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`w-4 h-4 flex-shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </>
      )}
    >
      {(close) => (
        <PlanPicker
          onDone={() => {
            close()
            onPlanSelected?.()
          }}
        />
      )}
    </Popover>
  )
}

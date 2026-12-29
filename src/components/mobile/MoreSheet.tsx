import { useCurriculumStore } from '../../store/curriculumStore'
import BottomSheet from './BottomSheet'

interface Props {
  open: boolean
  onClose: () => void
  onReport: () => void
}

const ROW = 'w-full min-h-[48px] rounded-lg border border-hairline px-4 text-left text-base font-medium'

/** Menú "Más" de la barra inferior: lo que en escritorio vive suelto en el encabezado. */
export default function MoreSheet({ open, onClose, onReport }: Props) {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const resetPlan = useCurriculumStore((s) => s.resetPlan)

  const handleReset = () => {
    if (!window.confirm('¿Reiniciar el plan? Se borran tus materias aprobadas, llevando y planeadas de este plan.')) return
    resetPlan()
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Más opciones">
      <div className="flex flex-col gap-2">
        <button
          onClick={() => {
            onClose()
            onReport()
          }}
          className={`${ROW} text-ink`}
        >
          Reportar un problema
        </button>
        {activePlan && (
          <button onClick={handleReset} className={`${ROW} text-error`}>
            Reiniciar plan
          </button>
        )}
      </div>
    </BottomSheet>
  )
}

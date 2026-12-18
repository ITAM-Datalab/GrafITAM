import { useCurriculumStore } from '../../store/curriculumStore'
import BottomSheet from './BottomSheet'

interface Props {
  open: boolean
  onClose: () => void
  showBg: boolean
  onToggleBg: () => void
  onReport: () => void
}

const ROW = 'w-full min-h-[48px] rounded border border-itam-muted/50 px-4 text-left text-base font-semibold'

/** Menú "Más" de la barra inferior: lo que en escritorio vive suelto en el encabezado. */
export default function MoreSheet({ open, onClose, showBg, onToggleBg, onReport }: Props) {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const resetPlan = useCurriculumStore((s) => s.resetPlan)

  const handleReset = () => {
    // En escritorio "Reiniciar" no pide confirmación; aquí sí, porque es un toque dentro de un menú.
    if (!window.confirm('¿Reiniciar el plan? Se borran tus materias aprobadas, llevando y planeadas de este plan.')) return
    resetPlan()
    onClose()
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Más opciones">
      <div className="flex flex-col gap-2">
        <button onClick={onToggleBg} aria-pressed={showBg} className={ROW} style={{ color: '#0D3B2E' }}>
          Imagen de fondo: {showBg ? 'sí' : 'no'}
        </button>
        {activePlan && (
          <button onClick={handleReset} className={ROW} style={{ color: '#0D3B2E' }}>
            Reiniciar plan
          </button>
        )}
        <button
          onClick={() => {
            onClose()
            onReport()
          }}
          className={ROW}
          style={{ color: '#8C5E58' }}
        >
          Reportar un problema
        </button>
      </div>
    </BottomSheet>
  )
}

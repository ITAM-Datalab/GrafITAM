import { useEffect, useMemo, useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { planTitle } from '../../data/planTitle'
import { computeCreditProgress } from '../../algorithms/creditProgress'
import PlanPicker from '../PlanPicker'
import Logo from '../ui/Logo'

interface Props {
  /** Toque en el logo: pantalla de bienvenida. */
  onHome: () => void
  /** Se llama después de cargar el plan elegido (App pasa a Plan). */
  onPlanSelected: () => void
}

/**
 * Encabezado móvil: una sola fila con el logo y un botón con el plan activo y su avance.
 * Tocarlo abre `PlanPicker` a pantalla completa.
 */
export default function MobileHeader({ onHome, onPlanSelected }: Props) {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const [searching, setSearching] = useState(false)

  const progress = useMemo(
    () => (planData ? computeCreditProgress(planData, userState) : null),
    [planData, userState],
  )
  const title = activePlan ? planTitle(activePlan) : null

  useEffect(() => {
    if (!searching) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearching(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [searching])

  return (
    <>
      <header className="flex-shrink-0 flex items-center gap-3 px-3 py-2 bg-canvas border-b border-hairline">
        <button onClick={onHome} aria-label="Inicio de PlanITAM" className="min-h-[48px] px-1">
          <Logo className="text-[22px]" />
        </button>
        <button
          onClick={() => setSearching(true)}
          aria-label="Cambiar plan de estudios"
          className="flex-1 min-w-0 min-h-[48px] rounded-lg border border-hairline px-3 py-1 text-left"
        >
          {title ? (
            <>
              <span className="block truncate text-sm font-medium text-ink">{title.name}</span>
              <span className="block truncate text-[12px] text-muted">
                {progress && `${progress.approved} / ${progress.total} cr. (${progress.pct}%)`}
                {progress && progress.materiasLlevando > 0 && (
                  <span className="text-llevando"> · +{progress.llevando} llevando</span>
                )}
              </span>
            </>
          ) : (
            <span className="text-sm font-medium text-ink">Elegir plan de estudios</span>
          )}
        </button>
      </header>

      {searching && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Elegir plan de estudios"
          className="fixed inset-0 z-50 flex flex-col bg-canvas"
        >
          <div className="flex-shrink-0 flex items-center justify-between px-4 py-1 border-b border-hairline">
            <h2 className="font-serif text-[22px] text-ink">Tu plan de estudios</h2>
            <button onClick={() => setSearching(false)} className="min-h-[48px] px-3 text-sm font-medium text-primary-active">
              Cerrar
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {title && (
              <p className="mb-4 text-[13px] text-body">
                <strong className="font-medium text-ink">{title.name}</strong>
                <br />
                {title.detail}
              </p>
            )}
            <PlanPicker
              inline
              onDone={() => {
                setSearching(false)
                onPlanSelected()
              }}
            />
          </div>
        </div>
      )}
    </>
  )
}

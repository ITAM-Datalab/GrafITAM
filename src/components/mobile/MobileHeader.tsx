import { useEffect, useMemo, useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { buildPlanFilename, programNames } from '../../data/planIndex'
import { computeCreditProgress } from '../../algorithms/creditProgress'
import type { PlanMeta } from '../../types/curriculum'
import PlanSearchBar from '../PlanSearchBar'

interface Props {
  /** Se llama después de cargar el plan elegido (App salta de Manual a Plan). */
  onPlanSelected: () => void
}

/**
 * Encabezado móvil: una sola fila con el título y un botón con el plan activo y su avance.
 * Tocarlo abre la búsqueda de plan en pantalla completa. Reemplaza las ~7 filas apiladas
 * del encabezado de escritorio (que ocupaban ~43% de la pantalla).
 */
export default function MobileHeader({ onPlanSelected }: Props) {
  const activePlan = useCurriculumStore((s) => s.activePlan)
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const loadPlan = useCurriculumStore((s) => s.loadPlan)
  const [searching, setSearching] = useState(false)

  const progress = useMemo(
    () => (planData ? computeCreditProgress(planData, userState) : null),
    [planData, userState],
  )

  const planLabel = activePlan?.replace('-plan-estudios.json', '') ?? null
  const programName = planLabel ? programNames[planLabel.split('-')[0]] : undefined

  useEffect(() => {
    if (!searching) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearching(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [searching])

  const handleSelect = (meta: PlanMeta) => {
    loadPlan(buildPlanFilename(meta.program, meta.letter, meta.area))
    setSearching(false)
    onPlanSelected()
  }

  return (
    <>
      <header
        className="flex-shrink-0 flex items-center gap-3 px-3 py-2"
        style={{ background: '#0D3B2E', color: '#FCFAF8' }}
      >
        <span className="text-sm font-bold tracking-widest">GrafItam</span>
        <button
          onClick={() => setSearching(true)}
          aria-label="Cambiar plan de estudios"
          className="flex-1 min-w-0 min-h-[48px] rounded border border-white/30 px-3 py-1 text-left"
        >
          {planLabel ? (
            <>
              <span className="block truncate text-sm font-semibold">
                {planLabel}
                {programName && ` · ${programName}`}
              </span>
              {progress && (
                <span className="block text-xs opacity-80">
                  {progress.approved} / {progress.total} cr. ({progress.pct}%)
                  {progress.materiasLlevando > 0 && ` · +${progress.llevando} llevando`}
                </span>
              )}
            </>
          ) : (
            <span className="text-sm font-semibold">Elegir plan de estudios</span>
          )}
        </button>
      </header>

      {searching && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Elegir plan de estudios"
          className="fixed inset-0 z-50 flex flex-col bg-base-cream"
        >
          <div
            className="flex-shrink-0 flex items-center justify-between px-4 py-1"
            style={{ background: '#0D3B2E', color: '#FCFAF8' }}
          >
            <h2 className="text-base font-bold">Elegir plan</h2>
            <button onClick={() => setSearching(false)} className="min-h-[48px] px-3 text-sm font-semibold">
              Cerrar
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            <PlanSearchBar fullWidth autoFocus onSelect={handleSelect} />
            <p className="mt-3 text-xs opacity-60" style={{ color: '#0D3B2E' }}>
              Busca por carrera (Actuaría), código (CDA-B) o generación (2021).
            </p>
          </div>
        </div>
      )}
    </>
  )
}

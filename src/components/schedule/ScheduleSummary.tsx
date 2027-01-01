import { useEffect, useMemo, useState } from 'react'
import type { ScheduleGroup, SelectedGroups } from '../../types/schedule'
import type { PlanData } from '../../types/curriculum'
import { getCourseColor } from './coursePalette'
import { weeklyMinutes } from './format'
import { btnSecondarySm } from '../ui/styles'

interface Props {
  trackedCourseIds: string[]
  /** Materias que sí tienen grupos este periodo (el mismo total que la barra lateral). */
  total: number
  selectedGroups: SelectedGroups
  selectedGroupObjects: ScheduleGroup[]
  planData: PlanData | null
  courseNames: Record<string, string>
  /** El periodo no publica CRN: se listan y copian clave y grupo ("MAT-14100-001"). */
  sinCrn: boolean
  downloading: boolean
  onDownload: () => void
  /** "Copiar imagen" (solo teléfono); sin la función no se muestra el botón. */
  onCopyImage?: () => void
  /** "Llevar este horario" (solo en Planear horario); null si no hay grupos que copiar. */
  onLlevar?: (() => void) | null
}

/** Barra inferior: totales del horario, CRNs (o grupos, si aún no hay CRN) y exportación. */
export default function ScheduleSummary({
  trackedCourseIds,
  total,
  selectedGroups,
  selectedGroupObjects,
  planData,
  courseNames,
  sinCrn,
  downloading,
  onDownload,
  onCopyImage,
  onLlevar,
}: Props) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  const chosen = useMemo(
    () =>
      trackedCourseIds
        .filter((id) => selectedGroups[id])
        .map((id) => {
          const crn = selectedGroups[id]
          const grupo = selectedGroupObjects.find((g) => g.courseId === id)?.grupo
          return { id, code: sinCrn ? `${id}-${grupo ?? '?'}` : crn }
        }),
    [trackedCourseIds, selectedGroups, selectedGroupObjects, sinCrn],
  )

  const { credits, creditsUnknown } = useMemo(() => {
    let sum = 0
    let unknown = 0
    for (const { id } of chosen) {
      const c = planData?.[id]?.creditos
      if (typeof c === 'number') sum += c
      else unknown += 1
    }
    return { credits: sum, creditsUnknown: unknown }
  }, [chosen, planData])

  const hours = useMemo(() => {
    const h = weeklyMinutes(selectedGroupObjects) / 60
    return Number.isInteger(h) ? `${h}` : h.toFixed(1)
  }, [selectedGroupObjects])

  const copyCodes = async () => {
    const text = chosen.map((c) => c.code).join(', ')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      window.prompt(sinCrn ? 'Copia tus grupos:' : 'Copia tus CRNs:', text)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 px-4 md:px-6 py-2.5 md:py-3 border-t border-hairline bg-canvas">
      <dl className="flex items-baseline gap-5">
        <div>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-muted">Materias</dt>
          <dd className="font-serif text-xl md:text-2xl leading-none text-ink mt-1">
            {chosen.length}
            <span className="text-base text-muted"> / {total}</span>
          </dd>
        </div>
        <div title={creditsUnknown > 0 ? `${creditsUnknown} materia(s) agregadas por búsqueda no traen créditos` : undefined}>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-muted">Créditos</dt>
          <dd className="font-serif text-xl md:text-2xl leading-none text-ink mt-1">
            {credits}
            {creditsUnknown > 0 && <span className="text-base text-muted">+</span>}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-muted">Horas/semana</dt>
          <dd className="font-serif text-xl md:text-2xl leading-none text-ink mt-1">{hours}</dd>
        </div>
      </dl>

      <div className="flex-1 min-w-[200px]">
        <div className="text-[11px] uppercase tracking-[0.12em] text-muted mb-1.5">
          {sinCrn ? 'Tus grupos · CRN por publicar' : 'CRNs para inscribirte'}
        </div>
        {chosen.length === 0 ? (
          <p className="text-[13px] text-muted">Aún no eliges grupos.</p>
        ) : (
          <div className="flex flex-nowrap md:flex-wrap gap-1.5 overflow-x-auto no-scrollbar">
            {chosen.map(({ id, code }) => (
              <span
                key={id}
                title={courseNames[id] ?? id}
                className="inline-flex flex-shrink-0 items-center gap-1.5 rounded-full bg-surface-card px-2.5 py-0.5 font-mono text-[12px] text-ink"
              >
                <span
                  aria-hidden
                  className="w-2 h-2 rounded-full"
                  style={{ background: getCourseColor(id, trackedCourseIds).bg }}
                />
                {code}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onLlevar !== undefined && (
          <button
            onClick={() => onLlevar?.()}
            disabled={!onLlevar}
            title="Copia estos grupos a «Este semestre» y marca las materias como Llevando"
            className={`${btnSecondarySm} !text-llevando !border-llevando/40`}
          >
            ◐ Llevar este horario
          </button>
        )}
        <button onClick={copyCodes} disabled={chosen.length === 0} className={btnSecondarySm}>
          {copied ? '✓ ¡Copiados!' : sinCrn ? 'Copiar grupos' : 'Copiar CRNs'}
        </button>
        <button onClick={onDownload} disabled={downloading} className={btnSecondarySm}>
          {downloading ? 'Generando…' : 'Descargar Excel'}
        </button>
        {onCopyImage && (
          <button onClick={onCopyImage} disabled={chosen.length === 0} className={btnSecondarySm}>
            Copiar imagen
          </button>
        )}
      </div>
    </div>
  )
}

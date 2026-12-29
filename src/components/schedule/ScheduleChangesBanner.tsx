import { useScheduleStore } from '../../store/scheduleStore'
import { detectChanges } from '../../algorithms/scheduleChanges'
import type { ScheduleData } from '../../types/schedule'
import { btnSecondarySm } from '../ui/styles'
import { toTitleCase } from './format'

interface Props {
  periodo: string
  selections: Array<[string, string]>
  groupsByCourse: ScheduleData
}

export default function ScheduleChangesBanner({ periodo, selections, groupsByCourse }: Props) {
  const seen = useScheduleStore((s) => s.seenByPeriodo[periodo])
  const aceptarCambios = useScheduleStore((s) => s.aceptarCambios)
  const changes = detectChanges(seen ?? {}, selections, groupsByCourse)
  if (changes.length === 0) return null

  return (
    <div role="status" className="rounded-lg border border-primary bg-primary/10 px-3 py-2.5 text-[12px] text-body">
      <strong className="text-[13px] font-semibold text-ink">Cambió tu horario</strong>
      <ul className="mt-1 space-y-2">
        {changes.map((c) => (
          <li key={`${c.courseId}|${c.crn}`}>
            <strong className="font-medium text-ink">
              {toTitleCase(groupsByCourse[c.courseId]?.[0]?.nombre ?? c.courseId)}
            </strong>{' '}
            · Grupo {c.grupo}
            {c.gone ? (
              <div>Tu grupo ya no aparece en los datos oficiales.</div>
            ) : (
              <div>Cambió: {c.changed.join(', ')}</div>
            )}
            {c.before.map((line) => (
              <div key={line} className="text-muted">
                Antes: {line}
              </div>
            ))}
            {c.after.map((line) => (
              <div key={line}>Ahora: {line}</div>
            ))}
          </li>
        ))}
      </ul>
      <button onClick={() => aceptarCambios(periodo, selections)} className={`${btnSecondarySm} mt-2`}>
        Entendido
      </button>
    </div>
  )
}

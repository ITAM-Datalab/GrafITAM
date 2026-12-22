import { useScheduleStore } from '../../store/scheduleStore'
import { detectChanges } from '../../algorithms/scheduleChanges'
import type { ScheduleData } from '../../types/schedule'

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
    <div role="status" className="mb-3 rounded p-3 text-xs text-itam-dark" style={{ border: '2px solid #8C5E58' }}>
      <strong style={{ color: '#8C5E58' }}>Cambió tu horario</strong>
      <ul className="mt-1 space-y-2">
        {changes.map((c) => (
          <li key={`${c.courseId}|${c.crn}`}>
            <strong>{groupsByCourse[c.courseId]?.[0]?.nombre ?? c.courseId}</strong> · Grupo {c.grupo}
            {c.gone ? (
              <div>Tu grupo ya no aparece en los datos oficiales.</div>
            ) : (
              <div>Cambió: {c.changed.join(', ')}</div>
            )}
            {c.before.map((line) => (
              <div key={line} className="opacity-60">
                Antes: {line}
              </div>
            ))}
            {c.after.map((line) => (
              <div key={line}>Ahora: {line}</div>
            ))}
          </li>
        ))}
      </ul>
      <button
        onClick={() => aceptarCambios(periodo, selections)}
        className="mt-2 rounded px-3 py-1 font-semibold"
        style={{ background: '#8C5E58', color: '#FCFAF8' }}
      >
        Entendido
      </button>
    </div>
  )
}

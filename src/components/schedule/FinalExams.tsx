import { loadExamenesForPeriodo } from '../../data/examenesLoader'
import { selectedExams } from '../../algorithms/exams'
import type { ScheduleData, SelectedGroups } from '../../types/schedule'

interface Props {
  periodo: string
  selectedGroups: SelectedGroups
  groupsByCourse: ScheduleData
  courseNames: Record<string, string>
}

const fechaLarga = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })

export default function FinalExams({ periodo, selectedGroups, groupsByCourse, courseNames }: Props) {
  const exams = selectedExams(selectedGroups, groupsByCourse, loadExamenesForPeriodo(periodo))
  if (exams.length === 0) return null

  return (
    <section className="p-4 text-xs text-itam-dark">
      <h2 className="text-sm font-semibold mb-2">Exámenes finales</h2>
      <ul className="space-y-1.5">
        {exams.map((e) => (
          <li
            key={`${e.courseId}|${e.fecha}|${e.hora}|${e.salon}`}
            className="rounded px-2 py-1.5"
            style={{ border: e.choque ? '2px dashed #8C5E58' : '1px solid #8CA699' }}
          >
            <strong>
              {fechaLarga(e.fecha)} · {e.hora}
            </strong>{' '}
            · {courseNames[e.courseId] ?? e.courseId} · {e.salon ? `Salón ${e.salon}` : 'Salón por confirmar'}
            {e.choque && <strong style={{ color: '#8C5E58' }}> · Choca con otro examen</strong>}
          </li>
        ))}
      </ul>
    </section>
  )
}

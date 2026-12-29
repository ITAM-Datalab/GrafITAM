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
    <section className="mt-6 max-w-3xl">
      <h2 className="font-serif text-2xl text-ink">Exámenes finales</h2>
      <ul className="mt-2 space-y-1.5">
        {exams.map((e) => (
          <li
            key={`${e.courseId}|${e.fecha}|${e.hora}|${e.salon}`}
            className={`flex flex-wrap items-baseline gap-x-3 rounded-lg border px-3 py-2 text-[13px] text-body ${
              e.choque ? 'border-dashed border-error' : 'border-hairline'
            }`}
          >
            <strong className="font-medium text-ink first-letter:uppercase">
              {fechaLarga(e.fecha)} · {e.hora}
            </strong>
            <span>{courseNames[e.courseId] ?? e.courseId}</span>
            <span className="text-muted">{e.salon ? `Salón ${e.salon}` : 'Salón por confirmar'}</span>
            {e.choque && <strong className="font-medium text-error">⚠ Choca con otro examen</strong>}
          </li>
        ))}
      </ul>
    </section>
  )
}

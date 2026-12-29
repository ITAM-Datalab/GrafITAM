import { useCallback, useState } from 'react'
import { useCurriculumStore } from '../../store/curriculumStore'
import { useScheduleStore } from '../../store/scheduleStore'
import { loadExamenesForPeriodo } from '../../data/examenesLoader'
import type { TemporadaFinales } from '../../data/finales'
import { selectedExams, type SelectedExam } from '../../algorithms/exams'
import { promptCalendario, proximoFinal, yaPaso } from '../../algorithms/finals'
import { trackedCourseIds } from '../../algorithms/trackedCourses'

interface Props {
  temporada: TemporadaFinales
  ahora: string
}

const formatear = (iso: string, opciones: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-MX', { ...opciones, timeZone: 'UTC' })

const fechaCorta = (iso: string) => formatear(iso, { weekday: 'short', day: 'numeric', month: 'short' })
const salon = (e: SelectedExam) => (e.salon ? `Salón ${e.salon}` : 'Salón por confirmar')

/** Exámenes finales de las materias de "Este semestre", durante la temporada de finales. */
export default function FinalsSection({ temporada, ahora }: Props) {
  const planData = useCurriculumStore((s) => s.planData)
  const userState = useCurriculumStore((s) => s.userState)
  const periodo = useScheduleStore((s) => s.llevandoPeriodo)
  const groupsByCourse = useScheduleStore((s) => s.llevandoGroupsByCourse)
  const selectedGroups = useScheduleStore((s) => s.llevandoSelectedGroups)
  const manualIds = useScheduleStore((s) => s.llevandoManualIds)
  const [copiado, setCopiado] = useState<'si' | 'error' | null>(null)

  // La fila arranca en el próximo final, no en los que ya pasaron.
  const mostrarProximo = useCallback((li: HTMLLIElement | null) => {
    const fila = li?.parentElement
    if (li && fila) fila.scrollLeft += li.getBoundingClientRect().left - fila.getBoundingClientRect().left
  }, [])

  const titulo = (
    <h2 className="text-sm font-semibold mb-2 text-itam-dark">Exámenes finales · {temporada.label}</h2>
  )
  const aviso = (texto: string) => (
    <section className="p-4 border-b border-itam-muted/40 bg-base-bone">
      {titulo}
      <p className="text-xs text-itam-dark">{texto}</p>
    </section>
  )

  if (periodo !== temporada.slug) {
    return aviso(
      `Para ver tus finales, elige ${temporada.label} como periodo en "Este semestre" y marca tus grupos. ` +
        'Al cambiar de periodo se quitan los grupos elegidos del otro.',
    )
  }
  const data = loadExamenesForPeriodo(temporada.slug)
  if (Object.keys(data).length === 0) {
    return aviso('Dirección Escolar todavía no publica el calendario de exámenes de este periodo.')
  }

  const courseIds = trackedCourseIds({
    kind: 'llevando',
    planeadas: [],
    llevando: planData ? Object.keys(planData).filter((id) => userState[id]?.llevando) : [],
    manual: manualIds,
    selectedGroups,
  })
  const names = Object.fromEntries(
    courseIds.map((id) => [id, planData?.[id]?.nombre ?? groupsByCourse[id]?.[0]?.nombre ?? id]),
  )
  const exams = selectedExams(selectedGroups, groupsByCourse, data)
  const sinGrupo = courseIds.filter((id) => !selectedGroups[id])
  const sinExamen = courseIds.filter((id) => selectedGroups[id] && !exams.some((e) => e.courseId === id))

  if (exams.length === 0 && sinExamen.length === 0) {
    return aviso('Marca en "Este semestre" el grupo de cada materia que llevas para ver sus exámenes.')
  }

  const proximo = proximoFinal(exams, ahora)
  const pendientes = exams.filter((e) => !yaPaso(e, ahora))
  const prompt = promptCalendario(pendientes, names)

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopiado('si')
    } catch {
      setCopiado('error')
    }
  }

  return (
    <section className="p-4 border-b border-itam-muted/40 bg-base-bone text-itam-dark">
      {titulo}

      <ol className="flex gap-2 overflow-x-auto pb-1 snap-x">
        {exams.map((e) => {
          const paso = yaPaso(e, ahora)
          const esProximo = e === proximo
          return (
            <li
              key={`${e.courseId}|${e.fecha}|${e.hora}|${e.salon}`}
              ref={esProximo ? mostrarProximo : undefined}
              aria-current={esProximo ? 'true' : undefined}
              className={`w-36 flex-shrink-0 snap-start rounded-lg p-2 text-xs ${paso ? 'opacity-40' : ''}`}
              style={{
                border: esProximo ? '2px solid #1E5E4B' : '1px solid #8CA699',
                background: esProximo ? '#F4EFEB' : 'transparent',
              }}
            >
              <p className="font-semibold">
                {fechaCorta(e.fecha)} · {e.hora}
              </p>
              <p className="mt-1">{names[e.courseId]}</p>
              <p className="mt-1 opacity-70">{salon(e)}</p>
              {paso && <span className="sr-only">Ya pasó</span>}
            </li>
          )
        })}
      </ol>

      {sinGrupo.length > 0 && (
        <p className="mt-2 text-xs opacity-70">Sin grupo elegido: {sinGrupo.map((id) => names[id]).join(', ')}.</p>
      )}
      {sinExamen.length > 0 && (
        <p className="mt-2 text-xs opacity-70">
          Sin examen publicado: {sinExamen.map((id) => names[id]).join(', ')}. Confírmalo con tu profesor.
        </p>
      )}

      {pendientes.length > 0 && (
        <div className="mt-3">
          <button
            onClick={copiar}
            className="text-xs font-semibold rounded px-3 py-2 border"
            style={{ borderColor: '#1E5E4B', color: '#1E5E4B' }}
          >
            {copiado === 'si' ? '✓ Prompt copiado' : 'Copiar prompt para mi calendario'}
          </button>
          <p className="text-[11px] mt-1 opacity-70" aria-live="polite">
            {copiado === 'error'
              ? 'No se pudo copiar: abre "Ver prompt" y cópialo a mano.'
              : 'Pégalo en una IA conectada a tu calendario para que agregue los eventos.'}
          </p>
          <details className="mt-1 text-xs">
            <summary className="cursor-pointer">Ver prompt</summary>
            <pre className="mt-1 whitespace-pre-wrap select-all rounded border border-itam-muted/50 p-2 text-[11px]">
              {prompt}
            </pre>
          </details>
        </div>
      )}
    </section>
  )
}

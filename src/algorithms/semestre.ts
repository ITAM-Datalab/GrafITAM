import type { TemporadaFinales } from '../data/finales'
import type { ExamData, ScheduleData, SelectedGroups } from '../types/schedule'
import { selectedExams } from './exams'
import { DURACION_HORAS, lineaExamen } from './finals'
import { groupSessions } from './scheduleOverlap'

const DIA = 86_400_000
/** Código de día de los horarios -> [getUTCDay, nombre]. */
const DIAS: Record<string, [number, string]> = {
  LU: [1, 'lunes'],
  MA: [2, 'martes'],
  MI: [3, 'miércoles'],
  JU: [4, 'jueves'],
  VI: [5, 'viernes'],
  SA: [6, 'sábado'],
}

const ms = (fecha: string) => Date.parse(`${fecha}T00:00:00Z`)
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
const diaDe = (fecha: string) => new Date(ms(fecha)).getUTCDay()

interface Args {
  periodo: TemporadaFinales
  selected: SelectedGroups
  data: ScheduleData
  exams: ExamData
  names: Record<string, string>
}

/**
 * Texto para pedirle a un asistente de IA que agregue todo el semestre al calendario. Las
 * fechas sin clase se calculan aquí para que la IA no tenga que deducir puentes.
 * `null` si el periodo no tiene calendario capturado o no hay clases que agregar.
 */
export function promptSemestre({ periodo, selected, data, exams, names }: Args): string | null {
  const { clases } = periodo
  if (!clases) return null

  const eventos = Object.entries(selected).flatMap(([courseId, crn]) =>
    groupSessions((data[courseId] ?? []).filter((g) => g.crn === crn)).flatMap((sesion) =>
      sesion.dias.split(/\s+/).flatMap((codigo) => {
        const dia = DIAS[codigo]
        if (!dia) return []
        const [numero, nombre] = dia
        const primera = ms(clases.inicio) + ((numero - diaDe(clases.inicio) + 7) % 7) * DIA
        const ultima = ms(clases.fin) - ((diaDe(clases.fin) - numero + 7) % 7) * DIA
        if (primera > ultima) return []
        const excluir = clases.sinClases.filter(
          (f) => diaDe(f) === numero && ms(f) >= primera && ms(f) <= ultima,
        )
        return [
          [
            `- ${names[courseId] ?? courseId}`,
            `cada ${nombre}`,
            sesion.horario.replace('-', ' a '),
            `del ${iso(primera)} al ${iso(ultima)}`,
            sesion.salon ? `Salón ${sesion.salon}` : 'Salón por confirmar',
            sesion.profesores.join(' / '),
            ...(excluir.length > 0 ? [`excluir: ${excluir.join(', ')}`] : []),
          ].join(' | '),
        ]
      }),
    ),
  )
  if (eventos.length === 0) return null

  const finales = selectedExams(selected, data, exams)

  return [
    `Agrega a mi calendario mi semestre del ITAM (${periodo.label}).`,
    'Zona horaria: America/Mexico_City.',
    '',
    'Clases (eventos que se repiten cada semana):',
    ...eventos,
    '',
    'Fecha importante:',
    `- Último día para dar de baja materias | ${clases.ultimoDiaBaja} | todo el día`,
    '',
    ...(finales.length > 0
      ? [`Exámenes finales (la hora de fin es estimada, ${DURACION_HORAS} horas):`, ...finales.map((e) => lineaExamen(e, names))]
      : [`El calendario de exámenes finales todavía no está publicado. Van del ${periodo.inicio} al ${periodo.fin}; no los agregues.`]),
    '',
    'Instrucciones:',
    '- En los eventos semanales, no crees las fechas que aparecen en "excluir" (asuetos y puentes).',
    '- Usa el salón como ubicación.',
    '- Si ya existe un evento igual, no lo dupliques.',
    '- Antes de crear los eventos, muéstrame la lista para confirmarla.',
    '- Al terminar, revisa que no haya quedado ninguna clase en las fechas excluidas.',
    'Si no puedes editar mi calendario, dímelo.',
  ].join('\n')
}

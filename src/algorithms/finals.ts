import type { TemporadaFinales } from '../data/finales'
import type { SelectedExam } from './exams'

// Los instantes son hora de pared de Ciudad de México, "YYYY-MM-DDTHH:mm". Se leen como si
// fueran UTC solo para restarlos entre sí (la ciudad no cambia de horario desde 2022).

/** Días que la sección sigue visible después del último examen. */
export const DIAS_DE_GRACIA = 2
/** El calendario de exámenes no trae hora de fin. */
export const DURACION_HORAS = 3

const HORA = 3_600_000
const DIA = 24 * HORA

const ms = (instante: string) => Date.parse(`${instante}:00Z`)
const inicioDe = (e: { fecha: string; hora: string }) => ms(`${e.fecha}T${e.hora}`)

export function ahoraEnMexico(date: Date): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Mexico_City',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  )
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** Días de calendario entre hoy y `fecha` (0 = hoy). */
export function diasPara(fecha: string, ahora: string): number {
  return Math.round((ms(`${fecha}T00:00`) - ms(`${ahora.slice(0, 10)}T00:00`)) / DIA)
}

export function temporadaVigente(temporadas: TemporadaFinales[], ahora: string): TemporadaFinales | null {
  return temporadas.find((t) => diasPara(t.inicio, ahora) <= 0 && diasPara(t.fin, ahora) >= -DIAS_DE_GRACIA) ?? null
}

export function yaPaso(e: { fecha: string; hora: string }, ahora: string): boolean {
  return ms(ahora) >= inicioDe(e) + DURACION_HORAS * HORA
}

/** `exams` viene ordenado por fecha y hora (ver `selectedExams`). */
export function proximoFinal(exams: SelectedExam[], ahora: string): SelectedExam | null {
  return exams.find((e) => !yaPaso(e, ahora)) ?? null
}

function horaFin(hora: string): string {
  const [h, m] = hora.split(':').map(Number)
  if (h + DURACION_HORAS >= 24) return '23:59'
  return `${String(h + DURACION_HORAS).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function lineaExamen(e: SelectedExam, names: Record<string, string>): string {
  return (
    `- Final: ${names[e.courseId] ?? e.courseId} | ${e.fecha} | ${e.hora} a ${horaFin(e.hora)} | ` +
    (e.salon ? `Salón ${e.salon}` : 'Salón por confirmar')
  )
}

/** Texto para pedirle a un asistente de IA que agregue los exámenes al calendario. */
export function promptCalendario(exams: SelectedExam[], names: Record<string, string>): string {
  const lineas = exams.map((e) => lineaExamen(e, names))
  return [
    'Agrega a mi calendario estos exámenes finales del ITAM.',
    'Zona horaria: America/Mexico_City.',
    '',
    ...lineas,
    '',
    'Para cada evento:',
    '- Usa como título "Final: <materia>" y pon el salón como ubicación.',
    `- La hora de fin es estimada (${DURACION_HORAS} horas).`,
    '- Pon un recordatorio 1 día antes y otro 1 hora antes.',
    '- Si ya existe un evento igual, no lo dupliques.',
    'Antes de crear los eventos, muéstrame la lista para confirmarla. Si no puedes editar mi calendario, dímelo.',
  ].join('\n')
}

import type { ScheduleGroup } from '../types/schedule'
import { layoutDayBlocks } from './calendarLayout'
import { groupByCrn, groupSessions, parseDias, parseHorario } from './scheduleOverlap'

const WEEKDAYS = ['LU', 'MA', 'MI', 'JU', 'VI']

export interface ImageBlock {
  courseId: string
  nombre: string
  dia: string
  inicio: number
  fin: number
  horario: string
  salon: string
  /** Posición y ancho dentro de la columna del día, como fracción (0-1). */
  left: number
  width: number
}

export interface ImageModel {
  startHour: number
  endHour: number
  dias: string[]
  blocks: ImageBlock[]
}

/**
 * Qué lleva la imagen del horario: solo las horas que se usan. Empieza en la hora
 * de la primera clase y termina en la hora en punto siguiente a la última
 * (17:00 → 18:00, 19:30 → 20:00).
 */
export function buildImageModel(rows: ScheduleGroup[]): ImageModel {
  const byCourse = new Map<string, ScheduleGroup[]>()
  for (const row of rows) byCourse.set(row.courseId, [...(byCourse.get(row.courseId) ?? []), row])

  const sessions = Array.from(byCourse.values()).flatMap((courseRows) =>
    Array.from(groupByCrn(courseRows).values()).flatMap((crnRows) =>
      groupSessions(crnRows).flatMap((session) => {
        const { inicio, fin } = parseHorario(session.horario)
        if (fin <= inicio) return []
        const { courseId, nombre } = crnRows[0]
        return parseDias(session.dias).map((dia) => ({
          courseId,
          nombre,
          dia,
          inicio,
          fin,
          horario: session.horario,
          salon: session.salon,
        }))
      }),
    ),
  )

  const dias = sessions.some((s) => s.dia === 'SA') ? [...WEEKDAYS, 'SA'] : WEEKDAYS
  const blocks = dias.flatMap((dia) =>
    layoutDayBlocks(
      sessions.filter((s) => s.dia === dia),
      (s) => s,
    ).map(({ item, left, width }) => ({ ...item, left, width })),
  )

  return {
    startHour: blocks.length ? Math.floor(Math.min(...blocks.map((b) => b.inicio)) / 60) : 0,
    endHour: blocks.length ? Math.floor(Math.max(...blocks.map((b) => b.fin)) / 60) + 1 : 0,
    dias,
    blocks,
  }
}

import type { ScheduleGroup } from '../../types/schedule'
import { groupSessions, parseDias, parseHorario } from '../../algorithms/scheduleOverlap'
import { isProvisionalCrn } from '../../algorithms/provisionalCrn'

const LOWERCASE_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'en', 'a', 'para', 'por', 'con'])

/** "JOSE DEL NIÑO JESUS" → "Jose del Niño Jesus" (ITACA trae todo en mayúsculas). */
export function toTitleCase(text: string): string {
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, i) =>
      i > 0 && LOWERCASE_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ')
}

/** "09:00-10:30" → "9:00–10:30". */
export function formatHorario(horario: string): string {
  return horario.replace(/^0/, '').replace(/\s*-\s*0?/, '–')
}

/** "OTOÑO 2026 LICENCIATURA" → "Otoño 2026". */
export function formatPeriodoLabel(label: string): string {
  return toTitleCase(label.replace(/\s*LICENCIATURA\s*$/i, ''))
}

/** ISO → "21 sep 2026". */
export function formatScrapedDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(date)
    .replace('.', '')
}

/** "CRN 2341", o "CRN por confirmar" si el periodo es provisional y todavía no lo trae. */
export function crnLabel(crn: string): string {
  return isProvisionalCrn(crn) ? 'CRN por confirmar' : `CRN ${crn}`
}

/** Resumen corto de un CRN: "MA JU 9:30–11:00" (+ "· VI 12:00–14:00" si trae laboratorio). */
export function summarizeCrn(rows: ScheduleGroup[]): string {
  return groupSessions(rows)
    .map((s) => `${s.dias} ${formatHorario(s.horario)}`)
    .join(' · ')
}

/** Minutos de clase por semana de un conjunto de filas seleccionadas. */
export function weeklyMinutes(rows: ScheduleGroup[]): number {
  const seen = new Set<string>()
  let total = 0
  for (const row of rows) {
    // Varias filas del mismo CRN/horario/día (team-teaching) cuentan una sola vez.
    const key = `${row.courseId}|${row.crn}|${row.horario}|${row.dias}`
    if (seen.has(key)) continue
    seen.add(key)
    const { inicio, fin } = parseHorario(row.horario)
    total += Math.max(0, fin - inicio) * parseDias(row.dias).length
  }
  return total
}

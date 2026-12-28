import type { AutoPrefs } from '../types/schedule'
import type { ScheduleScoring } from './scheduleAssign'

/**
 * Convierte las preferencias de la UI en pesos para `autoAssignSchedule`:
 * importancia 10-100 → peso 0.2-2 (50 = 1); una preferencia apagada pesa 0.
 * La relación entre barras es la que decide qué preferencia gana cuando chocan
 * (ver los tests de jerarquía en `scheduleAssign.test.ts`).
 */
export function prefsToScoring(prefs: AutoPrefs): ScheduleScoring {
  const weight = (p: { enabled: boolean; importance: number }) => (p.enabled ? p.importance / 50 : 0)
  return {
    daysWeight: weight(prefs.fewerDays),
    gapsWeight: weight(prefs.noGaps),
    rangeWeight: weight(prefs.timeRange),
    rangeStart: prefs.timeRange.start,
    rangeEnd: prefs.timeRange.end,
  }
}

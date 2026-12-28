import type { ExcludedGroups, ScheduleData } from '../types/schedule'

/** Los datos del periodo sin los grupos que el alumno quitó: lo único que ve el generador. */
export function withoutExcluded(data: ScheduleData, excluded: ExcludedGroups): ScheduleData {
  return Object.fromEntries(
    Object.entries(data).map(([courseId, rows]) => {
      const out = excluded[courseId]
      return [courseId, out?.length ? rows.filter((r) => !out.includes(r.crn)) : rows]
    }),
  )
}

/** Cuántos grupos quitados siguen existiendo en el periodo, contando solo `courseIds`. */
export function countExcluded(data: ScheduleData, excluded: ExcludedGroups, courseIds: string[]): number {
  return courseIds.reduce((total, id) => {
    const existing = new Set((data[id] ?? []).map((r) => r.crn))
    return total + (excluded[id] ?? []).filter((crn) => existing.has(crn)).length
  }, 0)
}

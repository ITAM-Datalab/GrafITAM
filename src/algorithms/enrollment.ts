import type { ScheduleData, SelectedGroups } from '../types/schedule'

export interface Enrollment {
  /** Materias del plan a marcar como Llevando. */
  planCourses: string[]
  /** Materias agregadas por búsqueda que pasan a la lista de buscadas de Llevando. */
  manualCourses: string[]
  /** Materias que Llevando ya tenía con otro grupo y se reemplazan. */
  replaced: string[]
  /** Grupos resultantes de la pestaña Llevando. */
  nextGroups: SelectedGroups
}

/**
 * "Llevar este horario": qué pasa al copiar los grupos de una Opción a Llevando.
 * Solo se toman materias con un grupo elegido que todavía exista en el periodo;
 * lo que Llevando ya tenía se conserva y solo se reemplaza lo que coincide.
 */
export function computeEnrollment(
  optionGroups: SelectedGroups,
  planIds: Set<string>,
  groupsByCourse: ScheduleData,
  llevandoGroups: SelectedGroups,
  llevandoManual: string[],
): Enrollment {
  const valid = Object.entries(optionGroups).filter(([courseId, crn]) =>
    groupsByCourse[courseId]?.some((g) => g.crn === crn),
  )

  return {
    planCourses: valid.filter(([id]) => planIds.has(id)).map(([id]) => id),
    manualCourses: valid.filter(([id]) => !planIds.has(id) && !llevandoManual.includes(id)).map(([id]) => id),
    replaced: valid.filter(([id, crn]) => llevandoGroups[id] !== undefined && llevandoGroups[id] !== crn).map(([id]) => id),
    nextGroups: { ...llevandoGroups, ...Object.fromEntries(valid) },
  }
}

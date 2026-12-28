export type ScheduleKind = 'llevando' | 'opcion'

interface Params {
  kind: ScheduleKind
  /** Materias del plan marcadas como Planeada / Llevando, en orden del plan. */
  planeadas: string[]
  llevando: string[]
  /** Materias agregadas por búsqueda a la pestaña activa. */
  manual: string[]
  selectedGroups: Record<string, string>
}

/**
 * Materias que lista una pestaña de Planear Horario.
 * - Llevando refleja el estado actual: solo lo que está en Llevando (más sus buscadas).
 * - Una Opción es un horario guardado: además de las Planeadas, lista todo lo que tiene
 *   elegido, aunque la materia ya no esté Planeada (por ejemplo, tras "Llevar este horario").
 */
export function trackedCourseIds({ kind, planeadas, llevando, manual, selectedGroups }: Params): string[] {
  const ids = kind === 'llevando' ? [...llevando, ...manual] : [...planeadas, ...manual, ...Object.keys(selectedGroups)]
  return Array.from(new Set(ids))
}

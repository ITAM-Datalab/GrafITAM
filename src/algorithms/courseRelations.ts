import type { PlanData } from '../types/curriculum'
import type { UserStateMap } from '../types/store'

export interface PrereqInfo {
  id: string
  nombre: string
  aprobada: boolean
  llevando: boolean
}

export interface RelatedCourse {
  id: string
  nombre: string
}

export interface CourseRelations {
  prereqs: PrereqInfo[]
  coreqs: RelatedCourse[]
  /** Materias que tienen a esta como prerrequisito directo (no transitivo). */
  unlocks: RelatedCourse[]
}

/**
 * Prerrequisitos (con su estado), correquisitos y "desbloquea" de una materia. Lo usan el
 * tooltip del grafo (escritorio) y la hoja de materia (móvil). Si un id no está en el plan
 * (prerrequisito colgante) se muestra el id como nombre.
 */
export function courseRelations(courseId: string, planData: PlanData, userState: UserStateMap): CourseRelations {
  const course = planData[courseId]
  if (!course) return { prereqs: [], coreqs: [], unlocks: [] }

  return {
    prereqs: course.prerreqs.map((id) => ({
      id,
      nombre: planData[id]?.nombre ?? id,
      aprobada: userState[id]?.aprobada ?? false,
      llevando: userState[id]?.llevando ?? false,
    })),
    coreqs: course.coreqGroup.map((id) => ({ id, nombre: planData[id]?.nombre ?? id })),
    unlocks: Object.values(planData)
      .filter((c) => c.prerreqs.includes(courseId))
      .map((c) => ({ id: c.id, nombre: c.nombre })),
  }
}

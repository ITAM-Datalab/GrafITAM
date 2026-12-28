import type { Course, PlanData } from '../types/curriculum'
import type { UserStateMap } from '../types/store'

export interface SemesterGroup {
  semestre: number
  courses: Course[]
  creditos: number
}

/**
 * Agrupa las materias por semestre (`semestrePlaneado ?? semestre`, igual que el grafo),
 * ordenadas por semestre y, dentro de cada uno, por clave (mismo criterio que
 * `computeGridLayout`, así la lista y el grafo muestran el mismo orden).
 */
export function groupBySemester(planData: PlanData, userState: UserStateMap): SemesterGroup[] {
  const bySem = new Map<number, Course[]>()
  for (const course of Object.values(planData)) {
    const sem = userState[course.id]?.semestrePlaneado ?? course.semestre
    const list = bySem.get(sem)
    if (list) list.push(course)
    else bySem.set(sem, [course])
  }

  return [...bySem.entries()]
    .sort(([a], [b]) => a - b)
    .map(([semestre, courses]) => ({
      semestre,
      courses: [...courses].sort((a, b) => a.id.localeCompare(b.id)),
      creditos: courses.reduce((sum, c) => sum + c.creditos, 0),
    }))
}

/**
 * Primer semestre con alguna materia sin aprobar: donde el usuario "va". Si todo está
 * aprobado devuelve el último semestre; con un plan vacío, `null`.
 */
export function firstPendingSemester(groups: SemesterGroup[], userState: UserStateMap): number | null {
  if (groups.length === 0) return null
  const pending = groups.find((g) => g.courses.some((c) => !userState[c.id]?.aprobada))
  return (pending ?? groups[groups.length - 1]).semestre
}

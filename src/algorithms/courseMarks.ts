import type { PlanData } from '../types/curriculum'
import type { UserStateMap } from '../types/store'
import { clearMarksWhereApproved } from './enforceInvariant'
import { unapproveDescendants } from './unapproveDescendants'

export type Mark = 'llevando' | 'planeada'

/**
 * Aprueba `startIds` y sus ancestros, deteniéndose en toda materia que el usuario ya
 * marcó como Llevando o Planeada (incluidas las iniciales): esa marca es información
 * suya y no se pisa. A diferencia de `approveWithAncestors`, que aprueba todo.
 */
export function approveUnmarked(startIds: string[], planData: PlanData, userState: UserStateMap): UserStateMap {
  const next = { ...userState }
  const stack = [...startIds]

  while (stack.length > 0) {
    const id = stack.pop()!
    const current = next[id]
    if (current?.aprobada || current?.llevando || current?.planeada) continue

    next[id] = {
      ...(current ?? { planeada: false, semestrePlaneado: planData[id]?.semestre ?? 1 }),
      aprobada: true,
    }
    stack.push(...(planData[id]?.prerreqs ?? []))
  }

  return next
}

/** Pone o quita la marca Llevando/Planeada de una materia. Ambas son excluyentes. */
export function toggleMark(mark: Mark, courseId: string, planData: PlanData, userState: UserStateMap): UserStateMap {
  const course = planData[courseId]
  if (!course) return userState

  if (userState[courseId]?.[mark]) {
    return { ...userState, [courseId]: { ...userState[courseId], [mark]: false } }
  }

  let next = userState[courseId]?.aprobada ? unapproveDescendants(courseId, planData, userState) : userState

  const marked = [courseId, ...course.coreqGroup]
  const prereqs = marked.flatMap((id) => planData[id]?.prerreqs ?? [])
  next = clearMarksWhereApproved(approveUnmarked(prereqs, planData, next))

  for (const id of marked) {
    if (!next[id]) continue
    next[id] = { ...next[id], aprobada: false, llevando: mark === 'llevando', planeada: mark === 'planeada' }
  }
  return next
}

/** Pasa a Aprobada exactamente las materias en Llevando, sin arrastrar prerrequisitos. */
export function approveAllLlevando(userState: UserStateMap): UserStateMap {
  const next = { ...userState }
  for (const id of Object.keys(next)) {
    if (next[id].llevando) next[id] = { ...next[id], aprobada: true, llevando: false, planeada: false }
  }
  return next
}

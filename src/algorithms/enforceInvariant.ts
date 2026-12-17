import type { UserStateMap } from '../types/store'

/** Una materia aprobada no puede seguir marcada como Llevando ni como Planeada. */
export function clearMarksWhereApproved(userState: UserStateMap): UserStateMap {
  const next = { ...userState }
  for (const id of Object.keys(next)) {
    if (next[id]?.aprobada && (next[id].planeada || next[id].llevando)) {
      next[id] = { ...next[id], planeada: false, llevando: false }
    }
  }
  return next
}

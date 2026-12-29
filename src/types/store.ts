import type { PlanData, ProgramIndex } from './curriculum'

export interface CourseUserState {
  aprobada: boolean
  /** Cursándola ahora, sin calificación final. Ausente en estados persistidos antes de existir. */
  llevando?: boolean
  planeada: boolean
  semestrePlaneado: number
  /** Momento (Date.now()) en que se marcó como Planeada; ordena la lista de Planear horario. */
  planeadaEn?: number
}

export type UserStateMap = Record<string, CourseUserState>

export interface ValidationError {
  courseId: string
  prereqId: string
}

export interface CurriculumState {
  activePlan: string | null
  planData: PlanData | null
  programIndex: ProgramIndex
  userState: UserStateMap
  validationErrors: ValidationError[]

  showAvailable: boolean

  loadPlan: (filename: string, existingUserState?: UserStateMap) => void
  /** Elegir plan desde la UI: si solo cambia el área (mismo programa y letra) conserva el avance. */
  switchPlan: (filename: string) => void
  toggleApproval: (courseId: string) => void
  togglePlanned: (courseId: string) => void
  toggleLlevando: (courseId: string) => void
  /** Marca como Llevando las que no lo estén (a diferencia de toggleLlevando, no alterna). */
  markLlevando: (courseIds: string[]) => void
  approveLlevando: () => void
  setPlannedSemester: (courseId: string, sem: number) => void
  resetPlan: () => void
  /** Olvida el plan elegido y todo el avance (vuelve al estado de un alumno nuevo). */
  clearPlan: () => void
  toggleShowAvailable: () => void
}

import type { Course } from '../types/curriculum'
import type { UserStateMap, ValidationError } from '../types/store'

export type CourseVisualState =
  | 'error'
  | 'aprobada'
  | 'llevando'
  | 'planeada'
  | 'disponible'
  | 'disponibleSiPasas'
  | 'normal'

export interface CourseStateFlags {
  hasError: boolean
  aprobada: boolean
  llevando: boolean
  planeada: boolean
  /** Toggle "Disponibles" del store. */
  showAvailable: boolean
  allPrereqsApproved: boolean
  allPrereqsApprovedOrLlevando: boolean
}

/**
 * Estado visual de una materia. Prioridad (de mayor a menor):
 * error > aprobada > llevando > planeada > disponible > disponible si pasas > normal.
 * Fuente única para el nodo del grafo (`CourseNode`) y la lista móvil.
 */
export function computeCourseState(f: CourseStateFlags): CourseVisualState {
  if (f.hasError) return 'error'
  if (f.aprobada) return 'aprobada'
  if (f.llevando) return 'llevando'
  if (f.planeada) return 'planeada'
  const anyMark = f.aprobada || f.llevando || f.planeada
  if (f.showAvailable && !anyMark && f.allPrereqsApproved) return 'disponible'
  // Se puede meter siempre que se pase lo que se está llevando
  if (f.showAvailable && !anyMark && !f.allPrereqsApproved && f.allPrereqsApprovedOrLlevando) {
    return 'disponibleSiPasas'
  }
  return 'normal'
}

/** Banderas de una materia a partir del estado del usuario (versión no-reactiva, para listas). */
export function courseStateFlags(
  course: Course,
  userState: UserStateMap,
  validationErrors: ValidationError[],
  showAvailable: boolean,
): CourseStateFlags {
  const own = userState[course.id]
  return {
    hasError: validationErrors.some((e) => e.courseId === course.id),
    aprobada: own?.aprobada ?? false,
    llevando: own?.llevando ?? false,
    planeada: own?.planeada ?? false,
    showAvailable,
    allPrereqsApproved: course.prerreqs.every((id) => userState[id]?.aprobada ?? false),
    allPrereqsApprovedOrLlevando: course.prerreqs.every(
      (id) => userState[id]?.aprobada || userState[id]?.llevando,
    ),
  }
}

export interface CourseStateStyle {
  background: string
  border: string
  color: string
}

/** Colores por estado (mismos valores que la tabla de `src/components/CLAUDE.md`). */
export const COURSE_STATE_STYLES: Record<CourseVisualState, CourseStateStyle> = {
  error: { background: '#FCFAF8', border: '2px dashed #8C5E58', color: '#8C5E58' },
  aprobada: { background: '#1E5E4B', border: 'none', color: '#FCFAF8' },
  llevando: { background: '#FCFAF8', border: '2px solid #5762D5', color: '#5762D5' },
  planeada: { background: '#FCFAF8', border: '2px solid #8C5E58', color: '#8C5E58' },
  disponible: { background: '#FCFAF8', border: '2px solid #22C55E', color: '#15803D' },
  disponibleSiPasas: { background: '#FCFAF8', border: '2px dashed #22C55E', color: '#15803D' },
  normal: { background: '#FCFAF8', border: '1px solid #8CA699', color: '#0D3B2E' },
}

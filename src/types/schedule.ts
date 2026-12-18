export interface ScheduleGroup {
  courseId: string
  crn: string
  grupo: string
  nombre: string
  profesor: string
  horario: string
  dias: string
  salon: string
  campus: string
}

export type ScheduleData = Record<string, ScheduleGroup[]>
export type SelectedGroups = Record<string, string>

export interface HorarioPeriodo {
  slug: string
  label: string
  sCode: string
  scrapedAt: string
  materiasConGrupos: number
  /** La fuente no publica CRN: `crn` es el número de grupo y no debe mostrarse como CRN. */
  sinCrn?: boolean
}

export interface SavedSchedule {
  id: string
  name: string
  selectedGroups: SelectedGroups
}

export interface ScheduleState {
  // --- Opciones (pestaña "Planear Horario"): periodo propio ---
  selectedPeriodo: string | null
  /** Periodo default que existía la última vez que se abrió la app. */
  defaultPeriodoVisto?: string
  groupsByCourse: ScheduleData
  /** Espejo de conveniencia de la Opción activa del periodo actual. */
  selectedGroups: SelectedGroups

  schedulesByPeriodo: Record<string, SavedSchedule[]>
  activeScheduleIdByPeriodo: Record<string, string>
  /** Buscadas de las Opciones (compartidas entre ellas). */
  manualCourseIdsByPeriodo: Record<string, string[]>

  // --- Llevando (pestaña "Este semestre"): periodo propio, independiente de las Opciones ---
  llevandoPeriodo: string | null
  llevandoGroupsByCourse: ScheduleData
  llevandoSelectedGroups: SelectedGroups
  llevandoManualIds: string[]

  setPeriodo: (slug: string) => void
  selectGroup: (courseId: string, crn: string) => void
  clearGroup: (courseId: string) => void
  autoAssign: (courseIds: string[]) => void
  resetSchedule: () => void
  clearPeriodoSchedule: () => void

  createSchedule: (name?: string) => void
  renameSchedule: (id: string, name: string) => void
  deleteSchedule: (id: string) => void
  duplicateSchedule: (id: string, newName?: string) => void
  setActiveSchedule: (id: string) => void

  addManualCourse: (courseId: string) => void
  removeManualCourse: (courseId: string) => void

  setPeriodoLlevando: (slug: string) => void
  selectLlevandoGroup: (courseId: string, crn: string) => void
  clearLlevandoGroup: (courseId: string) => void
  addLlevandoManual: (courseId: string) => void
  removeLlevandoManual: (courseId: string) => void
  /** Copia los grupos de una Opción a Llevando; si los periodos difieren, Llevando pasa al de la Opción y se reemplaza. */
  copyToLlevando: (sourceId: string, planCourseIds: string[]) => void
}

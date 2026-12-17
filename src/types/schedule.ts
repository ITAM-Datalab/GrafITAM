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
  /** 'llevando': el horario del semestre que se está cursando; fijo, siempre el primero. */
  kind?: 'llevando'
  selectedGroups: SelectedGroups
}

export interface ScheduleState {
  selectedPeriodo: string | null
  /** Periodo default que existía la última vez que se abrió la app. */
  defaultPeriodoVisto?: string
  groupsByCourse: ScheduleData
  selectedGroups: SelectedGroups

  schedulesByPeriodo: Record<string, SavedSchedule[]>
  activeScheduleIdByPeriodo: Record<string, string>
  /** Buscadas de las Opciones (compartidas entre ellas). */
  manualCourseIdsByPeriodo: Record<string, string[]>
  /** Buscadas de la pestaña Llevando. */
  manualLlevandoIdsByPeriodo: Record<string, string[]>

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

  copyToLlevando: (sourceId: string, planCourseIds: string[]) => void

  addManualCourse: (courseId: string) => void
  removeManualCourse: (courseId: string) => void
}

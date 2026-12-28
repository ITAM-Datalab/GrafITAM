export interface ScheduleGroup {
  courseId: string
  /** CRN del ITAM, o "SIN-CRN-{grupo}" en un periodo provisional (ver algorithms/provisionalCrn.ts). */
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
/** Por materia, los CRN que el alumno no quiere que use el generador. */
export type ExcludedGroups = Record<string, string[]>

export interface HorarioPeriodo {
  slug: string
  label: string
  sCode: string
  scrapedAt: string
  materiasConGrupos: number
  /** Datos de una fuente no oficial, sin CRN; el scraper del ITAM los reemplaza cuando puede. */
  provisional?: boolean
  fuente?: { nombre: string; url: string }
}

export interface SavedSchedule {
  id: string
  name: string
  selectedGroups: SelectedGroups
  /**
   * Grupos que el alumno eligió a mano, del más viejo al más reciente. Una materia cuenta como
   * elegida a mano solo si este CRN sigue siendo el de `selectedGroups`; así, si el generador
   * la cambia deja de contar, y si se deshace vuelve a contar.
   */
  handPicked?: SelectedGroups
}

/** Una preferencia del auto-completar: si está activa y qué tanto importa (0-100). */
export interface AutoPref {
  enabled: boolean
  importance: number
}

/** Preferencias del auto-completar (persisten por navegador). */
export interface AutoPrefs {
  fewerDays: AutoPref
  noGaps: AutoPref
  timeRange: AutoPref & {
    /** Minutos desde medianoche. */
    start: number
    end: number
  }
}

export interface ScheduleState {
  selectedPeriodo: string | null
  /** Periodo más nuevo que este navegador ya vio; al aparecer otro se abre ese una vez. */
  latestPeriodoSeen: string | null
  groupsByCourse: ScheduleData
  selectedGroups: SelectedGroups

  schedulesByPeriodo: Record<string, SavedSchedule[]>
  activeScheduleIdByPeriodo: Record<string, string>
  manualCourseIdsByPeriodo: Record<string, string[]>
  /** Grupos quitados, por periodo; valen para todas las opciones (A, B…) de ese periodo. */
  excludedGroupsByPeriodo: Record<string, ExcludedGroups>
  autoPrefs: AutoPrefs

  setPeriodo: (slug: string) => void
  setAutoPrefs: (prefs: AutoPrefs) => void
  selectGroup: (courseId: string, crn: string) => void
  clearGroup: (courseId: string) => void
  /** Reemplaza los grupos quitados de una materia; si uno era el elegido, la deja sin grupo. */
  setExcludedGroups: (courseId: string, crns: string[]) => void
  /** Vuelve a permitir todos los grupos de todas las materias del periodo. */
  includeAllGroups: () => void
  /** Completa grupos para `courseIds` sin dejar choques (ver `completeSchedule`); `fresh` ignora la selección actual. */
  autoAssign: (courseIds: string[], options?: { fresh?: boolean }) => void
  /** Reemplaza la selección del horario activo (usado por "Deshacer"). */
  restoreSelectedGroups: (groups: SelectedGroups) => void
  resetSchedule: () => void
  clearPeriodoSchedule: () => void
  /** Borra los horarios guardados y materias agregadas de TODOS los periodos. */
  clearAllSchedules: () => void

  createSchedule: (name?: string) => void
  renameSchedule: (id: string, name: string) => void
  deleteSchedule: (id: string) => void
  duplicateSchedule: (id: string, newName?: string) => void
  setActiveSchedule: (id: string) => void

  addManualCourse: (courseId: string) => void
  removeManualCourse: (courseId: string) => void
}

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
/** Por materia, los CRN que el alumno no quiere que use el generador. */
export type ExcludedGroups = Record<string, string[]>

export interface HorarioPeriodo {
  slug: string
  label: string
  sCode: string
  scrapedAt: string
  materiasConGrupos: number
  /** La fuente no publica CRN: `crn` es el número de grupo y no debe mostrarse como CRN. */
  sinCrn?: boolean
}

/** Cómo se veía un grupo elegido la última vez que el usuario lo dio por visto. */
export type SeenGroups = Record<string, Array<Pick<ScheduleGroup, 'grupo' | 'dias' | 'horario' | 'salon' | 'profesor'>>>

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
  /** Grupos quitados, por periodo; valen para todas las Opciones de ese periodo. */
  excludedGroupsByPeriodo: Record<string, ExcludedGroups>
  autoPrefs: AutoPrefs

  // --- Llevando (pestaña "Este semestre"): periodo propio, independiente de las Opciones ---
  llevandoPeriodo: string | null
  llevandoGroupsByCourse: ScheduleData
  llevandoSelectedGroups: SelectedGroups
  llevandoManualIds: string[]

  /** Referencia para "cambió tu horario", por periodo y "clave|crn". */
  seenByPeriodo: Record<string, SeenGroups>
  registrarVistos: () => void
  aceptarCambios: (periodo: string, selections: Array<[string, string]>) => void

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
  /** Reemplaza la selección de la Opción activa (usado por "Deshacer"). */
  restoreSelectedGroups: (groups: SelectedGroups) => void
  resetSchedule: () => void
  clearPeriodoSchedule: () => void
  /** "Empezar de cero": borra Opciones de todos los periodos, Llevando, grupos quitados y preferencias. */
  clearAllSchedules: () => void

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

/** jsonExamenes/{slug}.json: exámenes finales por materia. */
export type ExamData = Record<string, Array<{ grupo: string; fecha: string; hora: string; salon: string }>>

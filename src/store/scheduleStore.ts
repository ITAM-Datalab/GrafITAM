import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { AutoPrefs, ScheduleState, SavedSchedule, SelectedGroups } from '../types/schedule'
import { autoAssignSchedule, completeSchedule } from '../algorithms/scheduleAssign'
import { prefsToScoring } from '../algorithms/schedulePrefs'
import { reconcileExcluded, reconcileSchedules, resolvePeriodo } from '../algorithms/provisionalCrn'
import { withoutExcluded } from '../algorithms/excludedGroups'
import { defaultPeriodoSlug, horarioPeriodos, loadHorariosForPeriodo } from '../data/horariosLoader'

const genId = () => Math.random().toString(36).slice(2, 10)

/** Por defecto: menos días y sin horas muertas activas a importancia media; rango apagado. */
export const DEFAULT_AUTO_PREFS: AutoPrefs = {
  fewerDays: { enabled: true, importance: 50 },
  noGaps: { enabled: true, importance: 50 },
  timeRange: { enabled: false, importance: 50, start: 9 * 60, end: 14 * 60 },
}


function defaultSchedule(name = 'Opción A'): SavedSchedule {
  return { id: genId(), name, selectedGroups: {} }
}

function ensureSchedules(
  schedulesByPeriodo: Record<string, SavedSchedule[]>,
  activeScheduleIdByPeriodo: Record<string, string>,
  periodo: string,
): { schedules: SavedSchedule[]; activeId: string } {
  let schedules = schedulesByPeriodo[periodo]
  if (!schedules || schedules.length === 0) {
    schedules = [defaultSchedule()]
  }
  let activeId = activeScheduleIdByPeriodo[periodo]
  if (!activeId || !schedules.some((s) => s.id === activeId)) {
    activeId = schedules[0].id
  }
  return { schedules, activeId }
}

export const useScheduleStore = create<ScheduleState>()(
  persist(
    (set, get) => {
      const writeActiveSelectedGroups = (periodo: string, groups: SelectedGroups) => {
        const { schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
        const activeId = activeScheduleIdByPeriodo[periodo]
        const schedules = (schedulesByPeriodo[periodo] ?? []).map((s) =>
          s.id === activeId ? { ...s, selectedGroups: groups } : s,
        )
        set({
          schedulesByPeriodo: { ...schedulesByPeriodo, [periodo]: schedules },
          selectedGroups: groups,
        })
      }

      return {
        selectedPeriodo: null,
        latestPeriodoSeen: null,
        groupsByCourse: {},
        selectedGroups: {},
        schedulesByPeriodo: {},
        activeScheduleIdByPeriodo: {},
        manualCourseIdsByPeriodo: {},
        excludedGroupsByPeriodo: {},
        autoPrefs: DEFAULT_AUTO_PREFS,

        setPeriodo: (slug) => {
          const { schedulesByPeriodo, activeScheduleIdByPeriodo, excludedGroupsByPeriodo } = get()
          const groupsByCourse = loadHorariosForPeriodo(slug)
          const ensured = ensureSchedules(schedulesByPeriodo, activeScheduleIdByPeriodo, slug)
          const activeId = ensured.activeId
          const schedules = reconcileSchedules(ensured.schedules, groupsByCourse)
          const active = schedules.find((s) => s.id === activeId)!
          set({
            selectedPeriodo: slug,
            groupsByCourse,
            schedulesByPeriodo: { ...schedulesByPeriodo, [slug]: schedules },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [slug]: activeId },
            excludedGroupsByPeriodo: {
              ...excludedGroupsByPeriodo,
              [slug]: reconcileExcluded(excludedGroupsByPeriodo[slug] ?? {}, groupsByCourse),
            },
            selectedGroups: active.selectedGroups,
          })
        },

        selectGroup: (courseId, crn) => {
          const { selectedPeriodo, selectedGroups } = get()
          if (!selectedPeriodo) return
          // Elegir a mano un grupo que se había quitado es quererlo de vuelta.
          const excluded = get().excludedGroupsByPeriodo[selectedPeriodo]?.[courseId] ?? []
          if (excluded.includes(crn)) get().setExcludedGroups(courseId, excluded.filter((c) => c !== crn))
          writeActiveSelectedGroups(selectedPeriodo, { ...selectedGroups, [courseId]: crn })
          // Anotarlo como elegido a mano, al final (el más reciente).
          const { schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          set({
            schedulesByPeriodo: {
              ...schedulesByPeriodo,
              [selectedPeriodo]: schedulesByPeriodo[selectedPeriodo].map((s) => {
                if (s.id !== activeScheduleIdByPeriodo[selectedPeriodo]) return s
                const { [courseId]: _previous, ...others } = s.handPicked ?? {}
                return { ...s, handPicked: { ...others, [courseId]: crn } }
              }),
            },
          })
        },

        clearGroup: (courseId) => {
          const { selectedPeriodo, selectedGroups } = get()
          if (!selectedPeriodo) return
          const next = { ...selectedGroups }
          delete next[courseId]
          writeActiveSelectedGroups(selectedPeriodo, next)
        },

        setExcludedGroups: (courseId, crns) => {
          const { selectedPeriodo, selectedGroups, excludedGroupsByPeriodo } = get()
          if (!selectedPeriodo) return
          const next = { ...excludedGroupsByPeriodo[selectedPeriodo], [courseId]: crns }
          if (crns.length === 0) delete next[courseId]
          set({ excludedGroupsByPeriodo: { ...excludedGroupsByPeriodo, [selectedPeriodo]: next } })
          if (crns.includes(selectedGroups[courseId])) get().clearGroup(courseId)
        },

        includeAllGroups: () => {
          const { selectedPeriodo, excludedGroupsByPeriodo } = get()
          if (!selectedPeriodo) return
          set({ excludedGroupsByPeriodo: { ...excludedGroupsByPeriodo, [selectedPeriodo]: {} } })
        },

        autoAssign: (courseIds, options) => {
          const {
            selectedPeriodo,
            groupsByCourse,
            selectedGroups,
            autoPrefs,
            excludedGroupsByPeriodo,
            schedulesByPeriodo,
            activeScheduleIdByPeriodo,
          } = get()
          if (!selectedPeriodo) return
          const tracked = Object.fromEntries(courseIds.map((id) => [id, groupsByCourse[id] ?? []]))
          const subset = withoutExcluded(tracked, excludedGroupsByPeriodo[selectedPeriodo] ?? {})
          const scoring = prefsToScoring(autoPrefs)
          if (options?.fresh) {
            writeActiveSelectedGroups(selectedPeriodo, autoAssignSchedule(subset, {}, scoring))
            return
          }
          const active = schedulesByPeriodo[selectedPeriodo]?.find(
            (s) => s.id === activeScheduleIdByPeriodo[selectedPeriodo],
          )
          writeActiveSelectedGroups(
            selectedPeriodo,
            completeSchedule(subset, selectedGroups, active?.handPicked ?? {}, scoring),
          )
        },

        setAutoPrefs: (prefs) => set({ autoPrefs: prefs }),

        restoreSelectedGroups: (groups) => {
          const { selectedPeriodo } = get()
          if (!selectedPeriodo) return
          writeActiveSelectedGroups(selectedPeriodo, { ...groups })
        },

        resetSchedule: () => {
          const { selectedPeriodo } = get()
          if (!selectedPeriodo) return
          writeActiveSelectedGroups(selectedPeriodo, {})
        },

        clearPeriodoSchedule: () => {
          const {
            selectedPeriodo,
            schedulesByPeriodo,
            activeScheduleIdByPeriodo,
            manualCourseIdsByPeriodo,
            excludedGroupsByPeriodo,
          } = get()
          if (!selectedPeriodo) return
          const fresh = defaultSchedule()
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: [fresh] },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: fresh.id },
            manualCourseIdsByPeriodo: { ...manualCourseIdsByPeriodo, [selectedPeriodo]: [] },
            excludedGroupsByPeriodo: { ...excludedGroupsByPeriodo, [selectedPeriodo]: {} },
            selectedGroups: {},
          })
        },

        clearAllSchedules: () => {
          const { selectedPeriodo } = get()
          set({
            schedulesByPeriodo: {},
            activeScheduleIdByPeriodo: {},
            manualCourseIdsByPeriodo: {},
            excludedGroupsByPeriodo: {},
            selectedGroups: {},
            autoPrefs: DEFAULT_AUTO_PREFS,
          })
          // Recrea el "Opción A" vacío del periodo actual (invariante: siempre hay al menos uno).
          if (selectedPeriodo) get().setPeriodo(selectedPeriodo)
        },

        createSchedule: (name) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          const schedule = defaultSchedule(name?.trim() || `Opción ${schedules.length + 1}`)
          const nextSchedules = [...schedules, schedule]
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: nextSchedules },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: schedule.id },
            selectedGroups: schedule.selectedGroups,
          })
        },

        renameSchedule: (id, name) => {
          const { selectedPeriodo, schedulesByPeriodo } = get()
          if (!selectedPeriodo || !name.trim()) return
          const schedules = (schedulesByPeriodo[selectedPeriodo] ?? []).map((s) =>
            s.id === id ? { ...s, name: name.trim() } : s,
          )
          set({ schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: schedules } })
        },

        deleteSchedule: (id) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          if (schedules.length <= 1) return
          const nextSchedules = schedules.filter((s) => s.id !== id)
          const wasActive = activeScheduleIdByPeriodo[selectedPeriodo] === id
          const nextActiveId = wasActive ? nextSchedules[0].id : activeScheduleIdByPeriodo[selectedPeriodo]
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: nextSchedules },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: nextActiveId },
            ...(wasActive ? { selectedGroups: nextSchedules[0].selectedGroups } : {}),
          })
        },

        duplicateSchedule: (id, newName) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          const source = schedules.find((s) => s.id === id)
          if (!source) return
          const copy: SavedSchedule = {
            id: genId(),
            name: newName?.trim() || `${source.name} (copia)`,
            selectedGroups: { ...source.selectedGroups },
            handPicked: { ...source.handPicked },
          }
          const nextSchedules = [...schedules, copy]
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: nextSchedules },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: copy.id },
            selectedGroups: copy.selectedGroups,
          })
        },

        setActiveSchedule: (id) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedule = (schedulesByPeriodo[selectedPeriodo] ?? []).find((s) => s.id === id)
          if (!schedule) return
          set({
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: id },
            selectedGroups: schedule.selectedGroups,
          })
        },

        addManualCourse: (courseId) => {
          const { selectedPeriodo, manualCourseIdsByPeriodo } = get()
          if (!selectedPeriodo) return
          const current = manualCourseIdsByPeriodo[selectedPeriodo] ?? []
          if (current.includes(courseId)) return
          set({
            manualCourseIdsByPeriodo: {
              ...manualCourseIdsByPeriodo,
              [selectedPeriodo]: [...current, courseId],
            },
          })
        },

        removeManualCourse: (courseId) => {
          const { selectedPeriodo, manualCourseIdsByPeriodo } = get()
          if (!selectedPeriodo) return
          const current = manualCourseIdsByPeriodo[selectedPeriodo] ?? []
          set({
            manualCourseIdsByPeriodo: {
              ...manualCourseIdsByPeriodo,
              [selectedPeriodo]: current.filter((id) => id !== courseId),
            },
          })
          get().clearGroup(courseId)
        },
      }
    },
    {
      name: 'grafitam-schedule',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        selectedPeriodo: state.selectedPeriodo,
        latestPeriodoSeen: state.latestPeriodoSeen,
        schedulesByPeriodo: state.schedulesByPeriodo,
        activeScheduleIdByPeriodo: state.activeScheduleIdByPeriodo,
        manualCourseIdsByPeriodo: state.manualCourseIdsByPeriodo,
        excludedGroupsByPeriodo: state.excludedGroupsByPeriodo,
        autoPrefs: state.autoPrefs,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        // Datos guardados antes de existir las preferencias (o con una forma vieja): completar con los defaults.
        const saved = state.autoPrefs as Partial<AutoPrefs> | undefined
        state.autoPrefs = {
          fewerDays: { ...DEFAULT_AUTO_PREFS.fewerDays, ...saved?.fewerDays },
          noGaps: { ...DEFAULT_AUTO_PREFS.noGaps, ...saved?.noGaps },
          timeRange: { ...DEFAULT_AUTO_PREFS.timeRange, ...saved?.timeRange },
        }
        const slug = resolvePeriodo(
          state.selectedPeriodo,
          state.latestPeriodoSeen,
          horarioPeriodos.map((p) => p.slug),
        )
        state.selectedPeriodo = slug
        state.latestPeriodoSeen = defaultPeriodoSlug()
        state.groupsByCourse = slug ? loadHorariosForPeriodo(slug) : {}
        if (slug) {
          const { schedules: saved, activeId } = ensureSchedules(
            state.schedulesByPeriodo,
            state.activeScheduleIdByPeriodo,
            slug,
          )
          const schedules = reconcileSchedules(saved, state.groupsByCourse)
          state.schedulesByPeriodo = { ...state.schedulesByPeriodo, [slug]: schedules }
          state.activeScheduleIdByPeriodo = { ...state.activeScheduleIdByPeriodo, [slug]: activeId }
          state.excludedGroupsByPeriodo = {
            ...state.excludedGroupsByPeriodo,
            [slug]: reconcileExcluded(state.excludedGroupsByPeriodo[slug] ?? {}, state.groupsByCourse),
          }
          state.selectedGroups = schedules.find((s) => s.id === activeId)?.selectedGroups ?? {}
        } else {
          state.selectedGroups = {}
        }
      },
    },
  ),
)

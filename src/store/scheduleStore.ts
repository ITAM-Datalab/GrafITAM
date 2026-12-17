import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { ScheduleState, SavedSchedule, SelectedGroups } from '../types/schedule'
import { autoAssignSchedule } from '../algorithms/scheduleAssign'
import { computeEnrollment } from '../algorithms/enrollment'
import { defaultPeriodoSlug, horarioPeriodos, loadHorariosForPeriodo } from '../data/horariosLoader'
import { resolvePeriodoInicial } from '../algorithms/periodoInicial'

const genId = () => Math.random().toString(36).slice(2, 10)

function defaultSchedule(name = 'Opción A'): SavedSchedule {
  return { id: genId(), name, selectedGroups: {} }
}

function llevandoSchedule(): SavedSchedule {
  return { id: genId(), name: 'Llevando', kind: 'llevando', selectedGroups: {} }
}

const isOpcion = (s: SavedSchedule) => s.kind !== 'llevando'

/**
 * Todo periodo tiene la pestaña Llevando primero (también migra estados guardados antes
 * de que existiera) y al menos una Opción. Por defecto queda activa la primera Opción.
 */
export function ensureSchedules(
  schedulesByPeriodo: Record<string, SavedSchedule[]>,
  activeScheduleIdByPeriodo: Record<string, string>,
  periodo: string,
): { schedules: SavedSchedule[]; activeId: string } {
  const existing = schedulesByPeriodo[periodo] ?? []
  const llevando = existing.find((s) => s.kind === 'llevando') ?? llevandoSchedule()
  let opciones = existing.filter(isOpcion)
  if (opciones.length === 0) opciones = [defaultSchedule()]
  const schedules = [llevando, ...opciones]

  let activeId = activeScheduleIdByPeriodo[periodo]
  if (!activeId || !schedules.some((s) => s.id === activeId)) {
    activeId = opciones[0].id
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

      const activeSchedule = () => {
        const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
        if (!selectedPeriodo) return undefined
        return schedulesByPeriodo[selectedPeriodo]?.find((s) => s.id === activeScheduleIdByPeriodo[selectedPeriodo])
      }

      return {
        selectedPeriodo: null,
        groupsByCourse: {},
        selectedGroups: {},
        schedulesByPeriodo: {},
        activeScheduleIdByPeriodo: {},
        manualCourseIdsByPeriodo: {},
        manualLlevandoIdsByPeriodo: {},

        setPeriodo: (slug) => {
          const { schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          const { schedules, activeId } = ensureSchedules(schedulesByPeriodo, activeScheduleIdByPeriodo, slug)
          const active = schedules.find((s) => s.id === activeId)!
          set({
            selectedPeriodo: slug,
            groupsByCourse: loadHorariosForPeriodo(slug),
            schedulesByPeriodo: { ...schedulesByPeriodo, [slug]: schedules },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [slug]: activeId },
            selectedGroups: active.selectedGroups,
          })
        },

        selectGroup: (courseId, crn) => {
          const { selectedPeriodo, selectedGroups } = get()
          if (!selectedPeriodo) return
          writeActiveSelectedGroups(selectedPeriodo, { ...selectedGroups, [courseId]: crn })
        },

        clearGroup: (courseId) => {
          const { selectedPeriodo, selectedGroups } = get()
          if (!selectedPeriodo) return
          const next = { ...selectedGroups }
          delete next[courseId]
          writeActiveSelectedGroups(selectedPeriodo, next)
        },

        autoAssign: (courseIds) => {
          const { selectedPeriodo, groupsByCourse } = get()
          if (!selectedPeriodo) return
          const subset = Object.fromEntries(courseIds.map((id) => [id, groupsByCourse[id] ?? []]))
          writeActiveSelectedGroups(selectedPeriodo, autoAssignSchedule(subset))
        },

        resetSchedule: () => {
          const { selectedPeriodo } = get()
          if (!selectedPeriodo) return
          writeActiveSelectedGroups(selectedPeriodo, {})
        },

        clearPeriodoSchedule: () => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo, manualCourseIdsByPeriodo } = get()
          if (!selectedPeriodo) return
          // Llevando no se toca: es el estado actual, no un borrador.
          const fresh = defaultSchedule()
          const llevando = (schedulesByPeriodo[selectedPeriodo] ?? []).find((s) => s.kind === 'llevando') ?? llevandoSchedule()
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: [llevando, fresh] },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: fresh.id },
            manualCourseIdsByPeriodo: { ...manualCourseIdsByPeriodo, [selectedPeriodo]: [] },
            selectedGroups: {},
          })
        },

        createSchedule: (name) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          const schedule = defaultSchedule(name?.trim() || `Opción ${schedules.filter(isOpcion).length + 1}`)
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
            s.id === id && isOpcion(s) ? { ...s, name: name.trim() } : s,
          )
          set({ schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: schedules } })
        },

        deleteSchedule: (id) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          const target = schedules.find((s) => s.id === id)
          // Llevando no se borra, y siempre debe quedar al menos una Opción.
          if (!target || !isOpcion(target) || schedules.filter(isOpcion).length <= 1) return
          const nextSchedules = schedules.filter((s) => s.id !== id)
          const wasActive = activeScheduleIdByPeriodo[selectedPeriodo] === id
          const firstOpcion = nextSchedules.find(isOpcion)!
          const nextActiveId = wasActive ? firstOpcion.id : activeScheduleIdByPeriodo[selectedPeriodo]
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: nextSchedules },
            activeScheduleIdByPeriodo: { ...activeScheduleIdByPeriodo, [selectedPeriodo]: nextActiveId },
            ...(wasActive ? { selectedGroups: firstOpcion.selectedGroups } : {}),
          })
        },

        duplicateSchedule: (id, newName) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          const source = schedules.find((s) => s.id === id)
          if (!source || !isOpcion(source)) return
          const copy: SavedSchedule = {
            id: genId(),
            name: newName?.trim() || `${source.name} (copia)`,
            selectedGroups: { ...source.selectedGroups },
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

        copyToLlevando: (sourceId, planCourseIds) => {
          const { selectedPeriodo, schedulesByPeriodo, activeScheduleIdByPeriodo, groupsByCourse, manualLlevandoIdsByPeriodo } = get()
          if (!selectedPeriodo) return
          const schedules = schedulesByPeriodo[selectedPeriodo] ?? []
          const source = schedules.find((s) => s.id === sourceId)
          const llevando = schedules.find((s) => s.kind === 'llevando')
          if (!source || !llevando || source.id === llevando.id) return

          const manual = manualLlevandoIdsByPeriodo[selectedPeriodo] ?? []
          const enrollment = computeEnrollment(
            source.selectedGroups,
            new Set(planCourseIds),
            groupsByCourse,
            llevando.selectedGroups,
            manual,
          )
          const nextSchedules = schedules.map((s) => (s.id === llevando.id ? { ...s, selectedGroups: enrollment.nextGroups } : s))
          set({
            schedulesByPeriodo: { ...schedulesByPeriodo, [selectedPeriodo]: nextSchedules },
            manualLlevandoIdsByPeriodo: {
              ...manualLlevandoIdsByPeriodo,
              [selectedPeriodo]: [...manual, ...enrollment.manualCourses],
            },
            ...(activeScheduleIdByPeriodo[selectedPeriodo] === llevando.id ? { selectedGroups: enrollment.nextGroups } : {}),
          })
        },

        // El buscador escribe en la lista de la pestaña activa: Llevando tiene la suya.
        addManualCourse: (courseId) => {
          const { selectedPeriodo } = get()
          if (!selectedPeriodo) return
          const field = activeSchedule()?.kind === 'llevando' ? 'manualLlevandoIdsByPeriodo' : 'manualCourseIdsByPeriodo'
          const lists = get()[field]
          const current = lists[selectedPeriodo] ?? []
          if (current.includes(courseId)) return
          set({ [field]: { ...lists, [selectedPeriodo]: [...current, courseId] } })
        },

        removeManualCourse: (courseId) => {
          const { selectedPeriodo } = get()
          if (!selectedPeriodo) return
          const field = activeSchedule()?.kind === 'llevando' ? 'manualLlevandoIdsByPeriodo' : 'manualCourseIdsByPeriodo'
          const lists = get()[field]
          const current = lists[selectedPeriodo] ?? []
          set({ [field]: { ...lists, [selectedPeriodo]: current.filter((id) => id !== courseId) } })
          get().clearGroup(courseId)
        },
      }
    },
    {
      name: 'grafitam-schedule',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        selectedPeriodo: state.selectedPeriodo,
        defaultPeriodoVisto: state.defaultPeriodoVisto,
        schedulesByPeriodo: state.schedulesByPeriodo,
        activeScheduleIdByPeriodo: state.activeScheduleIdByPeriodo,
        manualCourseIdsByPeriodo: state.manualCourseIdsByPeriodo,
        manualLlevandoIdsByPeriodo: state.manualLlevandoIdsByPeriodo,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        const slug = resolvePeriodoInicial(
          state.selectedPeriodo,
          state.defaultPeriodoVisto,
          horarioPeriodos.map((p) => p.slug),
        )
        state.defaultPeriodoVisto = defaultPeriodoSlug() ?? undefined
        state.selectedPeriodo = slug
        state.groupsByCourse = slug ? loadHorariosForPeriodo(slug) : {}
        if (slug) {
          const { schedules, activeId } = ensureSchedules(
            state.schedulesByPeriodo,
            state.activeScheduleIdByPeriodo,
            slug,
          )
          state.schedulesByPeriodo = { ...state.schedulesByPeriodo, [slug]: schedules }
          state.activeScheduleIdByPeriodo = { ...state.activeScheduleIdByPeriodo, [slug]: activeId }
          state.selectedGroups = schedules.find((s) => s.id === activeId)?.selectedGroups ?? {}
        } else {
          state.selectedGroups = {}
        }
      },
    },
  ),
)
